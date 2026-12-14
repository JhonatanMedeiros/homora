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
import { formatJson, JSON_MAX_CHARS, JSON_MAX_DEPTH, type JsonFailureCode } from './json';

const EXAMPLE = {
  source: '{"b":1,"a":"\\u0041","n":9007199254740993,"a":2}',
  mode: 'pretty',
};

const fileError = (code: string) => {
  if (code === 'too-big') return t('tools.fileTooBig', { limit: String(JSON_MAX_CHARS) });
  if (code === 'encoding') return t('tools.fileEncoding');
  if (code === 'cancelled') return t('tools.fileCancelled');
  return t('tools.fileFailed');
};

function problem(error: JsonFailureCode, line?: number, column?: number): string {
  if (error === 'empty') return t('tools.json.error.empty');
  if (error === 'size') return t('tools.json.error.size', { limit: String(JSON_MAX_CHARS) });
  if (error === 'depth') return t('tools.json.error.depth', { limit: String(JSON_MAX_DEPTH) });
  if (error === 'nodes') return t('tools.json.error.nodes');
  return t('tools.json.error.syntax', { line: line ?? 1, column: column ?? 1 });
}

/** Local JSON indent and compact. The original text stays in the editor for comparison. */
export default function JsonTool({ services }: { services: readonly Service[] }) {
  void services;
  const draft = useToolDraft('json', EXAMPLE);
  const [readError, setReadError] = useState('');
  const source = draft.fields.source ?? '';
  const mode = draft.fields.mode === 'compact' ? 'compact' : 'pretty';
  const formatted = formatJson(source, mode);
  const open = (file: File) => {
    const controller = new AbortController();
    const stop = trackToolStop(() => controller.abort());
    void (async () => {
      try {
        const text = await readLocalText(file, JSON_MAX_CHARS, controller.signal);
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
      title={t('tools.json.title')}
      description={t('tools.json.description')}
      example={<p>{t('tools.json.example')}</p>}
      onClear={() => {
        setReadError('');
        return draft.clear();
      }}
      actions={
        formatted.ok ? (
          <>
            <ToolCopyButton text={formatted.text} key={draft.revision} />
            <ToolDownloadButton
              filename={t('tools.json.downloadName')}
              content={formatted.text}
              type="application/json"
            />
          </>
        ) : null
      }
    >
      <p className="text-sm text-muted-foreground">{t('tools.json.limits')}</p>
      <p className="text-sm text-muted-foreground">{t('tools.json.compare')}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={mode === 'pretty' ? 'default' : 'outline'}
          aria-pressed={mode === 'pretty'}
          onClick={() => draft.update({ mode: 'pretty' })}
        >
          {t('tools.json.pretty')}
        </Button>
        <Button
          type="button"
          variant={mode === 'compact' ? 'default' : 'outline'}
          aria-pressed={mode === 'compact'}
          onClick={() => draft.update({ mode: 'compact' })}
        >
          {t('tools.json.compact')}
        </Button>
        <ToolFileButton id="json-file" accept="application/json,.json,text/plain" onPick={open} />
      </div>
      {readError ? <p role="alert">{fileError(readError)}</p> : null}
      <ToolColumns
        input={
          <ToolEditor
            id="json-source"
            label={t('tools.json.source')}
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
                {formatted.duplicates.length > 0 ? (
                  <div>
                    <h3 className="text-sm font-medium">{t('tools.json.duplicates')}</h3>
                    <ul className="mt-1 flex flex-col gap-1">
                      {formatted.duplicates.map((item) => (
                        <li key={`${item.line}:${item.column}:${item.key}`}>
                          {t('tools.json.duplicate', item)}
                        </li>
                      ))}
                    </ul>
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
