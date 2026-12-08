import type { ReactNode } from 'react';
import { t } from '@/i18n';

/** Render a small, safe subset of release Markdown. Never interpret HTML or arbitrary links. */
function inline(text: string): ReactNode[] {
  const result: ReactNode[] = [];
  const pattern = /\[([^\]\n]{1,200})\]\(([^)\s]{1,500})\)/g;
  let match: RegExpExecArray | null,
    start = 0;
  while ((match = pattern.exec(text))) {
    result.push(text.slice(start, match.index).replaceAll(/[`*]/g, ''));
    let safe = false;
    try {
      const url = new URL(match[2]);
      safe =
        url.protocol === 'https:' &&
        url.hostname === 'github.com' &&
        !url.username &&
        !url.password &&
        !url.port;
    } catch {
      /* Render text only. */
    }
    result.push(
      safe ? (
        <a
          key={match.index}
          href={match[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent-text underline underline-offset-4"
        >
          {match[1]}
        </a>
      ) : (
        match[1]
      ),
    );
    start = pattern.lastIndex;
  }
  result.push(text.slice(start).replaceAll(/[`*]/g, ''));
  return result;
}
/** A repeated line stays a second block. Position in the file is not its identity. */
function noteBlocks(text: string) {
  const seen = new Map<string, number>();
  const blocks: { key: string; kind: 'heading' | 'bullet' | 'paragraph'; text: string }[] = [];
  for (const line of text.split('\n').slice(0, 400)) {
    if (!line.trim() || /^---+$/.test(line.trim())) continue;
    const heading = /^#{1,4}\s+(.+)$/.exec(line);
    const bullet = /^\s*[-*]\s+(.+)$/.exec(line);
    const kind = heading ? 'heading' : bullet ? 'bullet' : 'paragraph';
    const content = heading?.[1] ?? bullet?.[1] ?? line;
    const base = `${kind}:${content}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    blocks.push({ key: count === 1 ? base : `${base}#${count}`, kind, text: content });
  }
  return blocks;
}
export function Notes({ text }: { text: string }) {
  if (!text.trim()) return <p className="text-sm text-muted-foreground">{t('releases.noNotes')}</p>;
  return (
    <div className="flex flex-col gap-2 break-words text-sm leading-relaxed">
      {noteBlocks(text).map((block) => {
        if (block.kind === 'heading')
          return (
            <h3 key={block.key} className="mt-3 text-base font-semibold">
              {inline(block.text)}
            </h3>
          );
        if (block.kind === 'bullet')
          return (
            <ul key={block.key} className="list-disc pl-5">
              <li>{inline(block.text)}</li>
            </ul>
          );
        return <p key={block.key}>{inline(block.text)}</p>;
      })}
    </div>
  );
}
