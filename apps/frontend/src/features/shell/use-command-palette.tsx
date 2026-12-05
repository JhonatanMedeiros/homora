import { useMemo, useState } from 'react';
import { linkLabel, linkOpenTarget, type Service, type ServiceLink } from '@homora/shared';
import { ArrowRight } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { CommandItem } from '@homora/ui/command';
import { StatusLight } from '@/components/status-light';
import { useAiSearchPreferences } from '@/hooks/use-ai-search-preferences';
import { useWebSearchPreferences } from '@/hooks/use-web-search-preferences';
import { buildSearchUrl, parseBang } from '@/lib/web-search';
import { t } from '@/i18n';
import { useRecentServices } from './use-recent-services';
import type { View } from '@/hooks/use-view-preferences';
import {
  filterServices,
  parseQuery,
  searchFields,
  sortServices,
  type PaletteSort,
} from './palette-search';
import { hostOf, type ServiceStatus } from '@/lib/services';
import { LINK_COLOR_CLASS, openAddress } from '@/lib/service-links';
import { cn } from '@homora/ui/lib/utils';

export type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  services: Service[];
  statuses: Record<number, ServiceStatus>;
  blockedIds: Set<number>;
  /** Opens the Services view arranged as the map. */
  onShowMap: () => void;
  onAddService: () => void;
  onToggleTheme: () => void;
  /** Navigates inside the app (read-only destinations; the palette never writes). */
  onNavigate: (path: string) => void;
  /** Closes the palette and scrolls to the service's card on the dashboard. */
  onGoToCard: (service: Service) => void;
  /** Name of the page a service's group is on; undefined with a single page. */
  pageName?: (service: Service) => string | undefined;
  view: View;
  onViewChange: (view: View) => void;
  showDescriptions: boolean;
  onShowDescriptionsChange: (show: boolean) => void;
  /** Shows the `g` + letter hints on the navigation rows. */
  shortcutsEnabled?: boolean;
};

export const SORTS: {
  id: PaletteSort;
  label: 'palette.sortRelevance' | 'palette.sortName' | 'palette.sortStatus';
}[] = [
  { id: 'relevance', label: 'palette.sortRelevance' },
  { id: 'name', label: 'palette.sortName' },
  { id: 'status', label: 'palette.sortStatus' },
];

/** At most this many extra addresses of one service show in the palette; the card has them all. */
export const PALETTE_LINKS_MAX = 4;
export const linkText = (link: ServiceLink) =>
  `${linkLabel(link)} ${link.type?.name ?? ''} ${link.url}`;

export const itemService = (value: string) => /^(?:service|recent)-(\d+)$/.exec(value)?.[1];

/** Ctrl/Cmd K or the header button: find a service, jump to it or to a section, run a common action. */

/** The state and actions of CommandPalette. */
export function useCommandPalette({
  open,
  onOpenChange,
  services,
  statuses,
  blockedIds,
  onShowMap,
  onAddService,
  onToggleTheme,
  onNavigate,
  onGoToCard,
  pageName,
  view,
  onViewChange,
  showDescriptions,
  onShowDescriptionsChange,
  shortcutsEnabled = false,
}: Props) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<PaletteSort>('relevance');
  const [highlighted, setHighlighted] = useState('');
  const { recent, remember } = useRecentServices();
  const webSearch = useWebSearchPreferences();
  const ai = useAiSearchPreferences();

  const parsed = useMemo(() => parseQuery(search), [search]);
  const visible = useMemo(
    () => sortServices(filterServices(services, statuses, blockedIds, parsed), statuses, sort),
    [services, statuses, blockedIds, parsed, sort],
  );
  const recentServices = useMemo(
    () =>
      recent
        .map((id) => services.find((service) => service.id === id))
        .filter((service): service is Service => Boolean(service)),
    [recent, services],
  );
  // Recents are a shortcut for the empty palette; once the person types they are just noise.
  const showRecent = !search.trim() && recentServices.length > 0;
  // With a status or group prefix the person is listing services, not looking for commands.
  const showCommands = !parsed.filtered;

  // Only the free text the person typed: prefixes (status:, group:) never leave the browser.
  const bang = webSearch.enabled ? parseBang(parsed.text) : null;
  const searchUrl = bang
    ? buildSearchUrl(bang.template, bang.text)
    : webSearch.template
      ? buildSearchUrl(webSearch.template, parsed.text)
      : null;

  const changeOpen = (next: boolean) => {
    if (!next) {
      setSearch('');
      setHighlighted('');
    }
    onOpenChange(next);
  };
  const run = (action: () => void) => {
    changeOpen(false);
    action();
  };
  const openService = (service: Service) =>
    run(() => {
      remember(service.id);
      openAddress(service.url, service.openTarget === 'same-tab' ? 'same-tab' : 'new-tab');
    });
  const openLink = (service: Service, link: ServiceLink) =>
    run(() => {
      remember(service.id);
      openAddress(link.url, linkOpenTarget(service, link));
    });
  const goToCard = (service: Service) =>
    run(() => {
      remember(service.id);
      onGoToCard(service);
    });

  /** Extra addresses sit right under their service while searching; the empty palette stays short. */
  const renderLinks = (service: Service) =>
    parsed.text
      ? (service.links ?? []).slice(0, PALETTE_LINKS_MAX).map((link) => (
          <CommandItem
            key={`extra-${service.id}-${link.id}`}
            value={`extra-${service.id}-${link.id}`}
            keywords={[searchFields(service), linkText(link)]}
            onSelect={() => openLink(service, link)}
            className="pl-7"
          >
            {link.type ? (
              <span
                className={cn(
                  'w-14 shrink-0 truncate rounded-sm px-1.5 py-0.5 text-center text-[0.625rem] font-semibold tracking-wider uppercase',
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
        ))
      : null;

  const renderService = (service: Service, prefix: 'service' | 'recent') => {
    const state = statuses[service.id]?.status ?? 'unknown';
    return (
      <CommandItem
        key={`${prefix}-${service.id}`}
        value={`${prefix}-${service.id}`}
        keywords={[searchFields(service)]}
        onSelect={() => openService(service)}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{service.name}</span>
          <span className="block truncate font-mono text-xs text-muted-foreground">
            {pageName?.(service) ? `${pageName(service)} · ` : ''}
            {service.category} · {hostOf(service.url)}
          </span>
        </span>
        <StatusLight state={state} blocked={blockedIds.has(service.id) && state !== 'available'} />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          tabIndex={-1}
          aria-label={t('palette.goToCard', { name: service.name })}
          title={t('palette.goToCard', { name: service.name })}
          onClick={(event) => {
            event.stopPropagation();
            goToCard(service);
          }}
        >
          <ArrowRight aria-hidden="true" />
        </Button>
      </CommandItem>
    );
  };

  return {
    open,
    onOpenChange,
    services,
    onShowMap,
    onAddService,
    onToggleTheme,
    onNavigate,
    view,
    onViewChange,
    showDescriptions,
    onShowDescriptionsChange,
    shortcutsEnabled,
    search,
    setSearch,
    sort,
    setSort,
    highlighted,
    setHighlighted,
    webSearch,
    ai,
    parsed,
    visible,
    recentServices,
    showRecent,
    showCommands,
    bang,
    searchUrl,
    changeOpen,
    run,
    goToCard,
    renderLinks,
    renderService,
  };
}
