import { linkLabel, type Service, type ServiceLink } from '@homora/shared';
import { ArrowRight, Ellipsis } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { CommandItem } from '@homora/ui/command';
import { cn } from '@homora/ui/lib/utils';
import { StatusLight } from '@/components/status-light';
import { t } from '@/i18n/index';
import { LINK_COLOR_CLASS } from '@/lib/service-links';
import { hostOf, type ServiceStatus } from '@/lib/services';
import { searchFields } from './palette-search';

/** At most this many extra addresses of one service show in the palette; the card has them all. */
const PALETTE_LINKS_MAX = 4;

const linkText = (link: ServiceLink) => `${linkLabel(link)} ${link.type?.name ?? ''} ${link.url}`;

/** Extra addresses sit right under their service while searching; the empty palette stays short. */
export function PaletteLinkItems({
  service,
  searching,
  onOpen,
}: {
  service: Service;
  searching: boolean;
  onOpen: (service: Service, link: ServiceLink) => void;
}) {
  if (!searching) return null;
  return (
    <>
      {(service.links ?? []).slice(0, PALETTE_LINKS_MAX).map((link) => (
        <CommandItem
          key={`extra-${service.id}-${link.id}`}
          value={`extra-${service.id}-${link.id}`}
          keywords={[searchFields(service), linkText(link)]}
          onSelect={() => onOpen(service, link)}
          className="pl-7"
        >
          {link.type ? (
            <span
              className={cn(
                'w-14 shrink-0 truncate rounded-sm px-1.5 py-0.5 text-center text-[11px] font-semibold tracking-wider uppercase',
                LINK_COLOR_CLASS[link.type.color],
              )}
            >
              {link.type.name}
            </span>
          ) : (
            <span aria-hidden="true" className="w-14 shrink-0" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate">
              {service.name} · {linkLabel(link)}
            </span>
            <span className="block truncate font-mono text-xs text-muted-foreground">
              {link.url.replace(/^https?:\/\//, '')}
            </span>
          </span>
        </CommandItem>
      ))}
    </>
  );
}

/** A service in the results: where it runs, its state and a button that goes to its card. */
export function PaletteServiceItem({
  service,
  prefix,
  state,
  blocked,
  latency,
  where,
  onOpen,
  onGoToCard,
  onActions,
}: {
  service: Service;
  prefix: 'service' | 'recent';
  state: ServiceStatus['status'] | 'unknown';
  blocked: boolean;
  latency: number | null | undefined;
  /** The page the service is on, when there is more than one. */
  where: string | undefined;
  onOpen: (service: Service) => void;
  onGoToCard: (service: Service) => void;
  onActions: (service: Service) => void;
}) {
  return (
    <CommandItem
      key={`${prefix}-${service.id}`}
      value={`${prefix}-${service.id}`}
      keywords={[searchFields(service)]}
      onSelect={() => onOpen(service)}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{service.name}</span>
        <span className="block truncate font-mono text-xs text-muted-foreground">
          {where ? `${where} · ` : ''}
          {service.category} · {hostOf(service.url)}
        </span>
      </span>
      {state === 'available' && typeof latency === 'number' && (
        <span className="shrink-0 font-mono text-xs text-muted-foreground max-sm:hidden">
          {Math.round(latency)} ms
        </span>
      )}
      <StatusLight state={state} blocked={blocked} />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        // On a phone the actions button is enough: it offers the card too.
        className="max-sm:hidden pointer-coarse:size-11"
        tabIndex={-1}
        aria-label={t('palette.goToCard', { name: service.name })}
        title={t('palette.goToCard', { name: service.name })}
        onClick={(event) => {
          event.stopPropagation();
          onGoToCard(service);
        }}
      >
        <ArrowRight aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="pointer-coarse:size-11"
        tabIndex={-1}
        aria-label={t('palette.actionsFor', { name: service.name })}
        title={t('palette.actionsFor', { name: service.name })}
        onClick={(event) => {
          event.stopPropagation();
          onActions(service);
        }}
      >
        <Ellipsis aria-hidden="true" />
      </Button>
    </CommandItem>
  );
}
