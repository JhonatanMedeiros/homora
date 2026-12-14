import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import { lineDiff, type DiffLine } from './line-diff';

const MARKS = { same: ' ', added: '+', removed: '−' } as const;

function Line({ kind, text }: DiffLine) {
  const spoken =
    kind === 'same'
      ? undefined
      : t(kind === 'added' ? 'themes.cssAdded' : 'themes.cssRemoved', { line: text });
  return (
    <li
      className={cn(
        'flex gap-2 px-2 whitespace-pre-wrap break-all',
        kind === 'added' && 'bg-primary/10',
        kind === 'removed' && 'bg-destructive/10 line-through',
      )}
    >
      <span aria-hidden="true">{MARKS[kind]}</span>
      {spoken && <span className="sr-only">{spoken}</span>}
      <span aria-hidden={spoken ? true : undefined}>{text}</span>
    </li>
  );
}

/** What activating would change, line by line, as text that nothing interprets. */
export function ThemeCssDiff({ current, next }: { current: string; next: string }) {
  if (current === next) return <p className="text-sm">{t('themes.cssSame')}</p>;
  return (
    <ul
      aria-label={t('themes.cssDiff')}
      tabIndex={0}
      className="max-h-48 overflow-auto rounded-md border py-1 font-mono text-xs"
    >
      {lineDiff(current, next).map((line, index) => (
        // The list is rebuilt as a whole; a line has no identity beyond its place.
        // oxlint-disable-next-line react/no-array-index-key
        <Line key={index} {...line} />
      ))}
    </ul>
  );
}
