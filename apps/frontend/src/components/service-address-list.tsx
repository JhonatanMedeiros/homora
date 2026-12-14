import type { ReactNode } from 'react';
import { Copy, ExternalLink } from 'lucide-react';
import { linkLabel, linkOpenTarget, type OpenTarget, type Service } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import { copyAddress } from '@/lib/copy-address';
import { handleServiceLaunch, LINK_COLOR_CLASS } from '@/lib/service-links';
import { hostOf } from '@/lib/services';
import { targetWord } from './link-open-target';

function AddressRow({
  serviceId,
  url,
  label,
  target,
  badge,
  onOpen,
}: {
  serviceId: number;
  url: string;
  label: string | null;
  target: OpenTarget;
  badge: ReactNode;
  onOpen: () => void;
}) {
  return (
    <li className="flex items-center gap-1 rounded-md hover:bg-accent focus-within:bg-accent">
      <a
        href={url}
        target={target === 'same-tab' ? undefined : '_blank'}
        rel="noopener noreferrer"
        onClick={(event) => {
          handleServiceLaunch(event, serviceId, url);
          onOpen();
        }}
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-2 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-3"
      >
        {badge}
        <span className="flex min-w-0 flex-1 flex-col">
          {label && <span className="truncate text-sm">{label}</span>}
          <span className="truncate font-mono text-xs text-muted-foreground">
            {url.replace(/^https?:\/\//, '')}
          </span>
        </span>
        <ExternalLink aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="sr-only">{t('links.opensIn', { where: targetWord(target) })}</span>
      </a>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="shrink-0 pointer-fine:opacity-0 pointer-fine:focus-visible:opacity-100 pointer-fine:[li:hover_&]:opacity-100 pointer-fine:[li:focus-within_&]:opacity-100"
        aria-label={t('links.copy', { url })}
        onClick={() => void copyAddress(url)}
      >
        <Copy />
      </Button>
    </li>
  );
}

/** The main address first, then the extras in order, each opening the way it is set to open. */
export function AddressList({ service, onOpen }: { service: Service; onOpen: () => void }) {
  const fallback = service.openTarget ?? 'new-tab';
  return (
    <ul aria-label={t('links.title', { name: service.name })} className="m-0 list-none p-0">
      <AddressRow
        serviceId={service.id}
        url={service.url}
        label={null}
        target={fallback}
        onOpen={onOpen}
        badge={
          <span className="w-16 shrink-0 rounded-sm bg-primary/15 px-1.5 py-0.5 text-center text-[0.625rem] font-semibold tracking-wider text-accent-text uppercase">
            {t('links.main')}
          </span>
        }
      />
      <li role="separator" className="mx-2 my-1 border-t" />
      {(service.links ?? []).map((link) => {
        const target = linkOpenTarget(service, link);
        const own = link.name ? link.name : null;
        return (
          <AddressRow
            key={link.id}
            serviceId={service.id}
            url={link.url}
            label={own ?? (link.type ? null : hostOf(link.url))}
            target={target}
            onOpen={onOpen}
            badge={
              link.type ? (
                <span
                  title={linkLabel(link)}
                  className={cn(
                    'w-16 shrink-0 truncate rounded-sm px-1.5 py-0.5 text-center text-[0.625rem] font-semibold tracking-wider uppercase',
                    LINK_COLOR_CLASS[link.type.color],
                  )}
                >
                  {link.type.name}
                </span>
              ) : (
                <span className="w-16 shrink-0" aria-hidden="true" />
              )
            }
          />
        );
      })}
    </ul>
  );
}
