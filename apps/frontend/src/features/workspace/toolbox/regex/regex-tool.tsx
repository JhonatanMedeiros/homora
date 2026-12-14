import { useEffect, useState } from 'react';
import type { Service } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { ToolCopyButton } from '../tool-actions';
import { ToolColumns, ToolEditor, ToolOutput, ToolTextField } from '../tool-fields';
import { ToolScreen } from '../tool-screen';
import { trackToolStop } from '../tool-session';
import { useToolDraft } from '../use-tool-draft';
import type { RegexEngineResult, RegexFailure, RegexMatchView } from './regex-engine';
import {
  REGEX_MAX_MATCHES,
  REGEX_MAX_OUTPUT,
  REGEX_MAX_PATTERN,
  REGEX_MAX_REPLACEMENT,
  REGEX_MAX_TEXT,
} from './regex-limits';
import { RegexRunError, runRegex, type RegexRunCode } from './regex-runner';

const FLAGS = ['d', 'g', 'i', 'm', 's', 'u', 'v', 'y'] as const;

const EXAMPLE = {
  pattern: '(?<port>\\d+)',
  flags: 'g',
  text: 'port 8080 and port 443',
  replacement: '[$<port>]',
};

type Run =
  | { key: string; phase: 'done'; result: RegexEngineResult }
  | { key: string; phase: 'run-error'; code: RegexRunCode };

function withFlag(current: string, flag: string): string {
  const selected = new Set(current);
  if (selected.has(flag)) selected.delete(flag);
  else selected.add(flag);
  return FLAGS.filter((item) => selected.has(item)).join('');
}

function highlighted(text: string, matches: readonly RegexMatchView[]) {
  const parts: { key: string; text: string; mark: boolean }[] = [];
  let cursor = 0;
  for (const match of matches) {
    if (match.start > cursor) {
      parts.push({ key: `t-${cursor}`, text: text.slice(cursor, match.start), mark: false });
    }
    if (match.end > match.start) {
      parts.push({
        key: `m-${match.start}`,
        text: text.slice(match.start, match.end),
        mark: true,
      });
    }
    cursor = Math.max(cursor, match.end);
  }
  if (cursor < text.length) {
    parts.push({ key: `t-${cursor}`, text: text.slice(cursor), mark: false });
  }
  return parts;
}

function failure(error: RegexFailure['error']): string {
  if (error === 'pattern') return t('tools.regex.error.pattern');
  if (error === 'flags') return t('tools.regex.error.flags');
  if (error === 'pattern-size') {
    return t('tools.regex.error.patternSize', { limit: String(REGEX_MAX_PATTERN) });
  }
  if (error === 'text-size')
    return t('tools.regex.error.textSize', { limit: String(REGEX_MAX_TEXT) });
  if (error === 'replacement-size') {
    return t('tools.regex.error.replacementSize', { limit: String(REGEX_MAX_REPLACEMENT) });
  }
  return t('tools.workerTimeout');
}

function runFailure(code: RegexRunCode): string {
  if (code === 'timeout') return t('tools.workerTimeout');
  if (code === 'cancelled') return t('tools.workerCancelled');
  return t('tools.workerFailed');
}

/** Local JavaScript regular expressions. Matching runs in a worker, never on this thread. */
export default function RegexTool({ services }: { services: readonly Service[] }) {
  void services;
  const draft = useToolDraft('regex', EXAMPLE);
  const pattern = draft.fields.pattern ?? '';
  const flags = draft.fields.flags ?? '';
  const text = draft.fields.text ?? '';
  const replacement = draft.fields.replacement ?? '';
  const key = JSON.stringify([pattern, flags, text, replacement]);
  const [run, setRun] = useState<Run | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const stop = trackToolStop(() => controller.abort());
    let active = true;
    void (async () => {
      try {
        const result = await runRegex({ pattern, flags, text, replacement }, controller.signal);
        if (active) setRun({ key, phase: 'done', result });
      } catch (error) {
        if (!active) return;
        const code = error instanceof RegexRunError ? error.code : 'failed';
        setRun({ key, phase: 'run-error', code });
      } finally {
        stop();
      }
    })();
    return () => {
      active = false;
      controller.abort();
      stop();
    };
  }, [flags, key, pattern, replacement, text]);
  const current = run?.key === key ? run : null;
  const result = current?.phase === 'done' ? current.result : null;
  const problem = current?.phase === 'run-error' ? runFailure(current.code) : '';
  const fieldError = result && !result.ok ? failure(result.error) : undefined;
  return (
    <ToolScreen
      title={t('tools.regex.title')}
      description={t('tools.regex.description')}
      example={<p>{t('tools.regex.example')}</p>}
      onClear={() => draft.clear()}
      actions={result?.ok ? <ToolCopyButton text={result.preview} key={draft.revision} /> : null}
    >
      <p className="text-sm text-muted-foreground">{t('tools.regex.limits')}</p>
      <p className="text-sm text-muted-foreground">{t('tools.regex.behavior')}</p>
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium">{t('tools.regex.flags')}</p>
        <div className="flex flex-wrap gap-2">
          {FLAGS.map((flag) => (
            <Button
              key={flag}
              type="button"
              variant={flags.includes(flag) ? 'default' : 'outline'}
              aria-pressed={flags.includes(flag)}
              onClick={() => draft.update({ flags: withFlag(flags, flag) })}
            >
              {t(`tools.regex.flag.${flag}`)}
            </Button>
          ))}
        </div>
      </div>
      <ToolTextField
        id="regex-pattern"
        label={t('tools.regex.pattern')}
        value={pattern}
        error={
          result && !result.ok && (result.error === 'pattern' || result.error === 'pattern-size')
            ? fieldError
            : undefined
        }
        onChange={(value) => draft.update({ pattern: value })}
      />
      <ToolTextField
        id="regex-replacement"
        label={t('tools.regex.replacement')}
        value={replacement}
        error={result && !result.ok && result.error === 'replacement-size' ? fieldError : undefined}
        onChange={(value) => draft.update({ replacement: value })}
      />
      <ToolColumns
        input={
          <ToolEditor
            id="regex-sample"
            label={t('tools.regex.sample')}
            value={text}
            error={
              result && !result.ok && (result.error === 'text-size' || result.error === 'flags')
                ? fieldError
                : undefined
            }
            onChange={(value) => draft.update({ text: value })}
          />
        }
        output={
          <ToolOutput label={t('tools.output')} live>
            {problem ? <p>{problem}</p> : null}
            {result && !result.ok ? <p>{fieldError}</p> : null}
            {result?.ok ? (
              <div className="flex flex-col gap-3">
                <p>{t('tools.regex.matches', { count: result.count })}</p>
                {result.truncatedMatches ? (
                  <p>{t('tools.regex.truncated', { count: REGEX_MAX_MATCHES })}</p>
                ) : null}
                <p className="whitespace-pre-wrap break-all">
                  {highlighted(text, result.matches).map((part) =>
                    part.mark ? (
                      <mark key={part.key} className="bg-accent text-accent-foreground">
                        {part.text}
                      </mark>
                    ) : (
                      <span key={part.key}>{part.text}</span>
                    ),
                  )}
                </p>
                <h3 className="text-sm font-medium">{t('tools.regex.list')}</h3>
                {result.matches.length === 0 ? <p>{t('tools.regex.none')}</p> : null}
                <ul className="flex flex-col gap-2">
                  {result.matches.map((match) => (
                    <li key={match.start}>
                      {match.empty ? (
                        <p>{t('tools.regex.emptyMatch', { start: match.start + 1 })}</p>
                      ) : (
                        <p>
                          {t('tools.regex.span', { start: match.start + 1, end: match.end })}{' '}
                          {match.excerpt}
                        </p>
                      )}
                      {match.groups.map((group) => (
                        <p key={group.index}>
                          {t('tools.regex.group', { index: group.index })}:{' '}
                          {group.value ?? t('tools.regex.missing')}
                        </p>
                      ))}
                      {match.named.map((group) => (
                        <p key={group.name}>
                          {group.name}: {group.value ?? t('tools.regex.missing')}
                        </p>
                      ))}
                    </li>
                  ))}
                </ul>
                <h3 className="text-sm font-medium">{t('tools.regex.preview')}</h3>
                {result.truncatedPreview ? (
                  <p>{t('tools.regex.previewTruncated', { limit: REGEX_MAX_OUTPUT })}</p>
                ) : null}
                <pre className="overflow-auto font-mono text-sm whitespace-pre-wrap break-all">
                  {result.preview}
                </pre>
              </div>
            ) : null}
            {current ? null : <p>{t('tools.working')}</p>}
          </ToolOutput>
        }
      />
    </ToolScreen>
  );
}
