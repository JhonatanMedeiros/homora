import { Button } from '@homora/ui/button';
import { useState } from 'react';
import { Badge } from '@homora/ui/badge';
import { integrationDefinition } from '@homora/integrations';

export function Highlight({ text, needle }: { text: string; needle: string }) {
  const index = needle ? text.toLowerCase().indexOf(needle) : -1;
  if (index < 0) return text;
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-sm bg-primary/25 text-inherit">
        {text.slice(index, index + needle.length)}
      </mark>
      {text.slice(index + needle.length)}
    </>
  );
}

export function ConnectionLogo({ type }: { type: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="font-mono text-xs font-semibold">{type.slice(0, 2).toUpperCase()}</span>
    );
  }
  return (
    <img
      src={`/brand-icons/${integrationDefinition(type)?.brandIcon ?? type}.svg`}
      alt=""
      className="size-5 object-contain"
      onError={() => setFailed(true)}
    />
  );
}

type GalleryOptionProps = {
  title: string;
  description: string;
  badge?: string;
  added?: boolean;
  /** Extra context shown while searching, such as the category. */
  meta?: string;
  needle: string;
  onPick: () => void;
  children: React.ReactNode;
};

export function GalleryOption({
  title,
  description,
  badge,
  added,
  meta,
  needle,
  onPick,
  children,
}: GalleryOptionProps) {
  return (
    <Button
      variant="ghost"
      type="button"
      onClick={onPick}
      className="h-auto p-0 whitespace-normal font-normal flex min-w-0 flex-col items-start gap-2 rounded-md border bg-card p-3 text-left transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <div className="flex h-8 w-full items-center justify-between gap-2">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-md bg-secondary text-secondary-foreground [&_svg]:size-4"
        >
          {children}
        </span>
        <div className="flex min-w-0 shrink-0 items-center gap-1.5">
          {meta && <span className="truncate text-[11px] text-muted-foreground">{meta}</span>}
          {badge && (
            <Badge variant={added ? 'success' : 'outline'} className="shrink-0 text-[11px]">
              {badge}
            </Badge>
          )}
        </div>
      </div>
      <div className="w-full min-w-0">
        <div className="truncate text-sm font-medium">
          <Highlight text={title} needle={needle} />
        </div>
        <p className="line-clamp-2 text-xs text-muted-foreground">
          <Highlight text={description} needle={needle} />
        </p>
      </div>
    </Button>
  );
}
