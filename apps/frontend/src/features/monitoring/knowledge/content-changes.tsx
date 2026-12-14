import type { RunbookContent } from '@homora/shared';
import { t } from '@/i18n';

const FIELDS = ['title', 'purpose', 'applicability', 'instructions', 'steps'] as const;
type Field = (typeof FIELDS)[number];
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

/** The fields a new text changes, each with what it replaces, as plain source. */
export function ContentChanges({
  before,
  after,
}: {
  before: Comparable | null;
  after: Comparable;
}) {
  const changed = FIELDS.filter((field) => asText(before, field) !== asText(after, field));
  if (changed.length === 0)
    return <p className="text-sm text-muted-foreground">{t('knowledge.changes.none')}</p>;
  return (
    <dl className="flex flex-col gap-3">
      {changed.map((field) => (
        <div key={field} className="flex flex-col gap-1">
          <dt className="text-sm font-semibold">{t(`knowledge.runbook.${field}`)}</dt>
          <dd className="grid gap-2 sm:grid-cols-2">
            {before && <Side label={t('knowledge.changes.before')} text={asText(before, field)} />}
            <Side label={t('knowledge.changes.after')} text={asText(after, field)} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
