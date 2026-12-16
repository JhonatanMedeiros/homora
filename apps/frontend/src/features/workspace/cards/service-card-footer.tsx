import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { cn } from '@homora/ui/lib/utils';
import { ServiceLinksMenu } from '@/components/service-links-menu';
import { StatusLight } from '@/components/status-light';
import { StatusMeta } from './service-card-common';
import type { ServiceCardLayoutProps } from './service-card.types';

/** The state of a tile at its foot, with the links menu and when it was last seen. */
export function ServiceTileFooter({
  service,
  view,
}: Pick<ServiceCardLayoutProps, 'service' | 'view'>) {
  const isBlocked = view.blocked;
  return (
    <div
      className={cn(
        'mt-auto flex items-center justify-between gap-3 border-t pt-3',
        view.failing && !isBlocked && 'border-destructive/35',
      )}
    >
      <StatusLight state={view.state} blocked={isBlocked} label={view.label} />
      <div className="relative z-10 -my-1 flex min-w-0 items-center gap-2">
        <ServiceLinksMenu service={service} side="top" className="-mr-1" />
        <StatusMeta tag={view.tag} meta={view.meta} title={view.title} />
      </div>
    </div>
  );
}

export function ServiceTileTags({
  tags,
  onTag,
}: {
  tags: NonNullable<ServiceCardLayoutProps['tags']>;
  onTag: ServiceCardLayoutProps['onTag'];
}) {
  return (
    <ul aria-label={t('form.tags')} className="m-0 flex list-none flex-wrap gap-1.5 p-0">
      {tags.map((tag) => (
        <li key={tag}>
          {onTag ? (
            <Button
              variant="ghost"
              type="button"
              onClick={() => onTag(tag)}
              className="h-auto p-0 whitespace-normal font-normal rounded-full border px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground pointer-coarse:py-1.5"
            >
              {tag}
            </Button>
          ) : (
            <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
              {tag}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
