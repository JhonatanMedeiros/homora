import { useState } from 'react';
import type { Service } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { LocalFileError, readLocalText } from '../read-local-file';
import { ToolCopyButton, ToolDownloadButton } from '../tool-actions';
import { ToolColumns, ToolEditor, ToolFileButton, ToolOutput } from '../tool-fields';
import { ToolScreen } from '../tool-screen';
import { trackToolStop } from '../tool-session';
import { useToolDraft } from '../use-tool-draft';
import {
  COMPOSE_MAX_EACH,
  readCompose,
  YAML_MAX_CHARS,
  type ComposeFailure,
  type ComposeModel,
  type ComposeNote,
} from './compose-model';

const EXAMPLE = {
  source: `services:
  web:
    depends_on:
      - db
    networks:
      - front
    volumes:
      - pages:/usr/share/nginx/html
  db:
    networks:
      - front
    volumes:
      - pages:/var/lib/db
networks:
  front: {}
volumes:
  pages: {}
`,
};

const COLUMNS = 4;
const CELL_W = 180;
const CELL_H = 64;

function fileError(code: string): string {
  if (code === 'too-big') return t('tools.fileTooBig', { limit: String(YAML_MAX_CHARS) });
  if (code === 'encoding') return t('tools.fileEncoding');
  if (code === 'cancelled') return t('tools.fileCancelled');
  return t('tools.fileFailed');
}

function problem(failure: ComposeFailure): string {
  if (failure.error === 'shape') return t('tools.compose.error.shape');
  if (failure.error === 'graph') {
    return t('tools.compose.error.graph', { limit: String(COMPOSE_MAX_EACH) });
  }
  if (failure.error === 'empty') return t('tools.compose.error.empty');
  if (failure.error === 'syntax') {
    return t('tools.compose.error.syntax', {
      line: failure.line ?? 1,
      column: failure.column ?? 1,
    });
  }
  if (failure.error === 'aliases') return t('tools.compose.error.aliases');
  if (failure.error === 'depth' || failure.error === 'nodes' || failure.error === 'documents') {
    return t('tools.compose.error.limits');
  }
  return t('tools.compose.error.size', { limit: String(YAML_MAX_CHARS) });
}

function noteText(note: ComposeNote): string {
  if (note === 'alias') return t('tools.compose.note.alias');
  if (note === 'include') return t('tools.compose.note.include');
  if (note === 'secrets') return t('tools.compose.note.secrets');
  if (note === 'bind') return t('tools.compose.note.bind');
  return t('tools.compose.note.extra-documents');
}

function kindText(kind: 'service' | 'network' | 'volume'): string {
  if (kind === 'service') return t('tools.compose.kind.service');
  if (kind === 'network') return t('tools.compose.kind.network');
  return t('tools.compose.kind.volume');
}

function summary(model: ComposeModel): string {
  return [
    t('tools.compose.services'),
    ...model.services.flatMap((service) => [
      service.name,
      `  ${t('tools.compose.depends')}: ${service.dependsOn.join(', ')}`,
      `  ${t('tools.compose.networks')}: ${service.networks.join(', ')}`,
      `  ${t('tools.compose.volumes')}: ${service.volumes.join(', ')}`,
    ]),
    t('tools.compose.networks'),
    model.networks.join(', '),
    t('tools.compose.volumes'),
    model.volumes.join(', '),
    t('tools.compose.unresolved'),
    ...model.unresolved.map((link) => `${link.from} ${kindText(link.kind)} ${link.name}`),
    t('tools.compose.cycles'),
    ...model.cycles.map((cycle) => cycle.join(' → ')),
  ].join('\n');
}

function layout(model: ComposeModel) {
  const points: { key: string; name: string; x: number; y: number }[] = [];
  const place = (names: readonly string[], kind: string, rowOffset: number) => {
    names.forEach((name, index) => {
      points.push({
        key: `${kind}:${name}`,
        name,
        x: 12 + (index % COLUMNS) * CELL_W,
        y: 12 + (rowOffset + Math.floor(index / COLUMNS)) * CELL_H,
      });
    });
  };
  place(
    model.services.map((service) => service.name),
    'service',
    0,
  );
  const serviceRows = Math.max(1, Math.ceil(model.services.length / COLUMNS));
  place(model.networks, 'network', serviceRows);
  const networkRows = Math.ceil(model.networks.length / COLUMNS);
  place(model.volumes, 'volume', serviceRows + networkRows);
  const volumeRows = Math.ceil(model.volumes.length / COLUMNS);
  return {
    points,
    width: 12 + COLUMNS * CELL_W,
    height: 28 + (serviceRows + networkRows + volumeRows) * CELL_H,
  };
}

function dependencyLines(
  model: ComposeModel,
  points: readonly { key: string; x: number; y: number }[],
) {
  const at = new Map(points.map((point) => [point.key, point]));
  const lines: { key: string; x1: number; y1: number; x2: number; y2: number }[] = [];
  for (const service of model.services) {
    const origin = at.get(`service:${service.name}`);
    if (!origin) continue;
    for (const name of service.dependsOn) {
      const target = at.get(`service:${name}`);
      if (!target || target === origin) continue;
      lines.push({
        key: `${service.name}->${name}`,
        x1: origin.x + 80,
        y1: origin.y + 22,
        x2: target.x + 80,
        y2: target.y + 22,
      });
    }
  }
  return lines;
}

function focusedKeys(model: ComposeModel, selected: string): Set<string> | null {
  if (!selected) return null;
  const service = model.services.find((item) => item.name === selected);
  if (!service) return null;
  const keys = new Set([`service:${selected}`]);
  for (const name of service.dependsOn) keys.add(`service:${name}`);
  for (const name of service.networks) keys.add(`network:${name}`);
  for (const name of service.volumes) keys.add(`volume:${name}`);
  for (const other of model.services) {
    const sharesNetwork = other.networks.some((name) => service.networks.includes(name));
    const sharesVolume = other.volumes.some((name) => service.volumes.includes(name));
    if (other.dependsOn.includes(selected) || sharesNetwork || sharesVolume) {
      keys.add(`service:${other.name}`);
    }
  }
  return keys;
}

/** Local Compose relationships. The diagram and the list show the same names. */
export default function ComposeTool({ services }: { services: readonly Service[] }) {
  void services;
  const draft = useToolDraft('compose', EXAMPLE);
  const [readError, setReadError] = useState('');
  const [scale, setScale] = useState(1);
  const [selected, setSelected] = useState('');
  const source = draft.fields.source ?? '';
  const parsed = readCompose(source);
  const open = (file: File) => {
    const controller = new AbortController();
    const stop = trackToolStop(() => controller.abort());
    void (async () => {
      try {
        const text = await readLocalText(file, YAML_MAX_CHARS, controller.signal);
        setReadError('');
        draft.update({ source: text });
      } catch (error) {
        setReadError(error instanceof LocalFileError ? error.code : 'failed');
      } finally {
        stop();
      }
    })();
  };
  const model = parsed.ok ? parsed.model : null;
  const active = model?.services.some((service) => service.name === selected) ? selected : '';
  const text = model ? summary(model) : '';
  const drawn = model ? layout(model) : null;
  const lines = model && drawn ? dependencyLines(model, drawn.points) : [];
  const focus = model ? focusedKeys(model, active) : null;
  return (
    <ToolScreen
      title={t('tools.compose.title')}
      description={t('tools.compose.description')}
      example={<p>{t('tools.compose.example')}</p>}
      onClear={() => {
        setReadError('');
        setScale(1);
        setSelected('');
        return draft.clear();
      }}
      actions={
        model ? (
          <>
            <ToolCopyButton text={text} key={draft.revision} />
            <ToolDownloadButton
              filename={t('tools.compose.downloadName')}
              content={text}
              type="text/plain"
            />
          </>
        ) : null
      }
    >
      <p className="text-sm text-muted-foreground">{t('tools.compose.limits')}</p>
      <p className="text-sm text-muted-foreground">{t('tools.compose.omitted')}</p>
      <ToolFileButton
        id="compose-file"
        accept=".yml,.yaml,text/yaml,application/yaml,text/plain"
        onPick={open}
      />
      {readError ? <p role="alert">{fileError(readError)}</p> : null}
      <ToolColumns
        input={
          <ToolEditor
            id="compose-source"
            label={t('tools.compose.source')}
            value={source}
            error={parsed.ok ? undefined : problem(parsed)}
            onChange={(value) => draft.update({ source: value })}
          />
        }
        output={
          <ToolOutput label={t('tools.output')} live>
            {model && drawn ? (
              <div className="flex flex-col gap-3">
                {model.notes.map((note) => (
                  <p key={note}>{noteText(note)}</p>
                ))}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setScale((value) => Math.min(2, value + 0.25))}
                  >
                    {t('tools.compose.zoomIn')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setScale((value) => Math.max(0.5, value - 0.25))}
                  >
                    {t('tools.compose.zoomOut')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setScale(1);
                      setSelected('');
                    }}
                  >
                    {t('tools.compose.reset')}
                  </Button>
                  <p>{t('tools.compose.zoom', { percent: String(Math.round(scale * 100)) })}</p>
                </div>
                <div className="overflow-auto">
                  <svg
                    width={drawn.width * scale}
                    height={drawn.height * scale}
                    viewBox={`0 0 ${drawn.width} ${drawn.height}`}
                    role="group"
                    aria-label={t('tools.compose.diagram')}
                  >
                    {lines.map((line) => (
                      <line
                        key={line.key}
                        x1={line.x1}
                        y1={line.y1}
                        x2={line.x2}
                        y2={line.y2}
                        strokeWidth={1.5}
                        className="stroke-border"
                      />
                    ))}
                    {drawn.points.map((point) => {
                      const dim = focus ? !focus.has(point.key) : false;
                      const selectable = point.key.startsWith('service:');
                      return (
                        <g
                          key={point.key}
                          opacity={dim ? 0.35 : 1}
                          role={selectable ? 'button' : undefined}
                          tabIndex={selectable ? 0 : undefined}
                          aria-label={selectable ? point.name : undefined}
                          aria-pressed={selectable ? active === point.name : undefined}
                          onClick={selectable ? () => setSelected(point.name) : undefined}
                          onKeyDown={
                            selectable
                              ? (event) => {
                                  if (event.key !== 'Enter' && event.key !== ' ') return;
                                  event.preventDefault();
                                  setSelected(point.name);
                                }
                              : undefined
                          }
                        >
                          <rect
                            x={point.x}
                            y={point.y}
                            width={160}
                            height={44}
                            rx={8}
                            className="fill-muted stroke-border"
                          />
                          <text
                            x={point.x + 8}
                            y={point.y + 28}
                            className="fill-foreground text-sm"
                          >
                            {point.name}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
                <h3 className="text-sm font-medium">{t('tools.compose.list')}</h3>
                <ul className="flex flex-col gap-2">
                  {model.services.map((service) => (
                    <li key={service.name}>
                      <Button
                        type="button"
                        variant={active === service.name ? 'default' : 'outline'}
                        aria-pressed={active === service.name}
                        onClick={() => setSelected(service.name)}
                      >
                        {service.name}
                      </Button>
                      <p>
                        {t('tools.compose.depends')}: {service.dependsOn.join(', ')}
                      </p>
                      <p>
                        {t('tools.compose.networks')}: {service.networks.join(', ')}
                      </p>
                      <p>
                        {t('tools.compose.volumes')}: {service.volumes.join(', ')}
                      </p>
                    </li>
                  ))}
                </ul>
                <h3 className="text-sm font-medium">{t('tools.compose.shared')}</h3>
                <p>
                  {t('tools.compose.networks')}: {model.networks.join(', ')}
                </p>
                <p>
                  {t('tools.compose.volumes')}: {model.volumes.join(', ')}
                </p>
                <h3 className="text-sm font-medium">{t('tools.compose.unresolved')}</h3>
                {model.unresolved.length === 0 ? <p>{t('tools.compose.none')}</p> : null}
                <ul>
                  {model.unresolved.map((link) => (
                    <li key={`${link.from}:${link.kind}:${link.name}`}>
                      {link.from} · {kindText(link.kind)} · {link.name}
                    </li>
                  ))}
                </ul>
                <h3 className="text-sm font-medium">{t('tools.compose.cycles')}</h3>
                {model.cycles.length === 0 ? <p>{t('tools.compose.none')}</p> : null}
                <ul>
                  {model.cycles.map((cycle) => (
                    <li key={cycle.join('>')}>{cycle.join(' → ')}</li>
                  ))}
                </ul>
                <h3 className="text-sm font-medium">{t('tools.compose.summary')}</h3>
                <pre className="overflow-auto font-mono text-sm whitespace-pre-wrap break-all">
                  {text}
                </pre>
              </div>
            ) : (
              <p>{parsed.ok ? '' : problem(parsed)}</p>
            )}
          </ToolOutput>
        }
      />
    </ToolScreen>
  );
}
