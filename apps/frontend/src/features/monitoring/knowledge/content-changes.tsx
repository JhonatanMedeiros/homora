import { useState } from 'react';
import type { RunbookContent } from '@homora/shared';
import { Badge } from '@homora/ui/badge';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { t } from '@/i18n';
import { diffWords } from './word-diff';

const FIELDS = ['title', 'purpose', 'applicability', 'instructions', 'steps'] as const;
type Field = (typeof FIELDS)[number];
type DiffMode = 'inline' | 'split';

/** A text being compared; a proposal's steps may not have ids yet. */
type Comparable = Omit<RunbookContent, 'steps'> & {
  steps: readonly Pick<RunbookContent['steps'][number], 'title' | 'detail'>[];
};

const asText = (content: Comparable | null, field: Field) => {
  if (!content) return '';
  if (field !== 'steps') return content[field];
  return content.steps
    .map((step, index) => `${index + 1}. ${step.title}${step.detail ? `\n${step.detail}` : ''}`)
    .join('\n');
};

function Side({ label, text }: { label: string; text: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <pre className="max-h-64 overflow-auto rounded-md border bg-muted p-2 font-mono text-xs break-words whitespace-pre-wrap">
        {text || t('knowledge.changes.nothing')}
      </pre>
    </div>
  );
}

function InlineFieldDiff({ beforeText, afterText }: { beforeText: string; afterText: string }) {
  const { tokens, added, removed } = diffWords(beforeText, afterText);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-end">
        <Badge variant="outline" className="font-mono text-[11px] tabular-nums">
          {t('knowledge.changes.summary', { added, removed })}
        </Badge>
      </div>
      <div
        data-homora="inline-diff"
        className="max-h-64 overflow-auto rounded-md border bg-muted/40 p-2.5 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap"
      >
        {tokens.length === 0 ? (
          <span className="text-muted-foreground">{t('knowledge.changes.nothing')}</span>
        ) : (
          tokens.map((token) => {
            if (token.kind === 'removed') {
              return (
                <del
                  key={token.id}
                  className="rounded-xs bg-destructive/15 px-0.5 text-destructive line-through"
                >
                  {token.text}
                </del>
              );
            }
            if (token.kind === 'added') {
              return (
                <ins
                  key={token.id}
                  className="rounded-xs bg-success/15 px-0.5 text-success no-underline"
                >
                  {token.text}
                </ins>
              );
            }
            return <span key={token.id}>{token.text}</span>;
          })
        )}
      </div>
    </div>
  );
}

/** The fields a new text changes: inline word-level diff by default, or side-by-side source. */
export function ContentChanges({
  before,
  after,
}: {
  before: Comparable | null;
  after: Comparable;
}) {
  const [mode, setMode] = useState<DiffMode>('inline');
  const changed = FIELDS.filter((field) => asText(before, field) !== asText(after, field));
  if (changed.length === 0)
    return <p className="text-sm text-muted-foreground">{t('knowledge.changes.none')}</p>;

  return (
    <div className="flex flex-col gap-3">
      {before && (
        <div className="flex justify-end">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={mode}
            aria-label={t('knowledge.changes.modeLabel')}
            onValueChange={(value) => {
              if (value === 'inline' || value === 'split') setMode(value);
            }}
          >
            <ToggleGroupItem value="inline" className="px-2.5 text-xs">
              {t('knowledge.changes.modeInline')}
            </ToggleGroupItem>
            <ToggleGroupItem value="split" className="px-2.5 text-xs">
              {t('knowledge.changes.modeSplit')}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      )}
      <dl className="m-0 flex flex-col gap-3">
        {changed.map((field) => {
          const beforeText = asText(before, field);
          const afterText = asText(after, field);
          return (
            <div key={field} className="flex flex-col gap-1">
              <dt className="text-sm font-semibold">{t(`knowledge.runbook.${field}`)}</dt>
              {before && mode === 'inline' ? (
                <dd className="m-0">
                  <InlineFieldDiff beforeText={beforeText} afterText={afterText} />
                </dd>
              ) : (
                <dd className="m-0 grid gap-2 sm:grid-cols-2">
                  {before && <Side label={t('knowledge.changes.before')} text={beforeText} />}
                  <Side label={t('knowledge.changes.after')} text={afterText} />
                </dd>
              )}
            </div>
          );
        })}
      </dl>
    </div>
  );
}
