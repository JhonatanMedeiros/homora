import { useState } from 'react';
import type { Service } from '@homora/shared';
import { t } from '@/i18n';
import { LocalFileError, readLocalText } from '../read-local-file';
import { ToolCopyButton, ToolDownloadButton } from '../tool-actions';
import { ToolColumns, ToolEditor, ToolFileButton, ToolOutput } from '../tool-fields';
import { ToolScreen } from '../tool-screen';
import { trackToolStop } from '../tool-session';
import { useToolDraft } from '../use-tool-draft';
import {
  formatYaml,
  YAML_MAX_ALIASES,
  YAML_MAX_CHARS,
  YAML_MAX_DEPTH,
  YAML_MAX_DOCUMENTS,
  type YamlFailureCode,
} from './bounded-yaml';

const EXAMPLE = {
  source:
    '# web service\nservices:\n  web:\n      image: "nginx:1.27"\n      ports:\n      - "8080:80"\n',
};

const fileError = (code: string) => {
  if (code === 'too-big') return t('tools.fileTooBig', { limit: String(YAML_MAX_CHARS) });
  if (code === 'encoding') return t('tools.fileEncoding');
  if (code === 'cancelled') return t('tools.fileCancelled');
  return t('tools.fileFailed');
};

function problem(error: YamlFailureCode, line?: number, column?: number): string {
  if (error === 'empty') return t('tools.yaml.error.empty');
  if (error === 'size') return t('tools.yaml.error.size', { limit: String(YAML_MAX_CHARS) });
  if (error === 'depth') return t('tools.yaml.error.depth', { limit: String(YAML_MAX_DEPTH) });
  if (error === 'nodes') return t('tools.yaml.error.nodes');
  if (error === 'documents') {
    return t('tools.yaml.error.documents', { limit: String(YAML_MAX_DOCUMENTS) });
  }
  if (error === 'aliases') {
    return t('tools.yaml.error.aliases', { limit: String(YAML_MAX_ALIASES) });
  }
  return t('tools.yaml.error.syntax', { line: line ?? 1, column: column ?? 1 });
}

/** Local YAML indent and check. The original text stays in the editor. */
export default function YamlTool({ services }: { services: readonly Service[] }) {
  void services;
  const draft = useToolDraft('yaml', EXAMPLE);
  const [readError, setReadError] = useState('');
  const source = draft.fields.source ?? '';
  const formatted = formatYaml(source);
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
  return (
    <ToolScreen
      title={t('tools.yaml.title')}
      description={t('tools.yaml.description')}
      example={<p>{t('tools.yaml.example')}</p>}
      onClear={() => {
        setReadError('');
        return draft.clear();
      }}
      actions={
        formatted.ok ? (
          <>
            <ToolCopyButton text={formatted.text} key={draft.revision} />
            <ToolDownloadButton
              filename={t('tools.yaml.downloadName')}
              content={formatted.text}
              type="application/yaml"
            />
          </>
        ) : null
      }
    >
      <p className="text-sm text-muted-foreground">{t('tools.yaml.limits')}</p>
      <p className="text-sm text-muted-foreground">{t('tools.yaml.losses')}</p>
      <ToolFileButton
        id="yaml-file"
        accept=".yaml,.yml,text/yaml,application/yaml,text/plain"
        onPick={open}
      />
      {readError ? <p role="alert">{fileError(readError)}</p> : null}
      <ToolColumns
        input={
          <ToolEditor
            id="yaml-source"
            label={t('tools.yaml.source')}
            value={source}
            error={
              formatted.ok ? undefined : problem(formatted.error, formatted.line, formatted.column)
            }
            onChange={(value) => draft.update({ source: value })}
          />
        }
        output={
          <ToolOutput label={t('tools.output')} live>
            {formatted.ok ? (
              <div className="flex flex-col gap-3">
                {formatted.warnings.length > 0 ? (
                  <div>
                    <h3 className="text-sm font-medium">{t('tools.yaml.warnings')}</h3>
                    <ul className="mt-1 flex flex-col gap-1">
                      {formatted.warnings.map((item) => (
                        <li key={item.id}>{t('tools.yaml.warning', item)}</li>
                      ))}
                    </ul>
                    {formatted.warningsOmitted ? <p>{t('tools.yaml.warningsOmitted')}</p> : null}
                  </div>
                ) : null}
                <pre className="overflow-auto font-mono text-sm whitespace-pre-wrap break-all">
                  {formatted.text}
                </pre>
              </div>
            ) : (
              <p>{problem(formatted.error, formatted.line, formatted.column)}</p>
            )}
          </ToolOutput>
        }
      />
    </ToolScreen>
  );
}
