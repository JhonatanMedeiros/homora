import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { linkOpenTarget, type Service, type ServiceLink } from '@homora/shared';
import { useAiSearchPreferences } from '@/hooks/use-ai-search-preferences';
import { useWebSearchPreferences } from '@/hooks/use-web-search-preferences';
import { buildSearchUrl, parseBang } from '@/lib/web-search';
import { PaletteLinkItems, PaletteServiceItem } from './palette-service-items';
import { copyPaletteServiceUrl } from './palette-copy';
import { useRecentServices } from '../use-recent-services';
import type { View } from '@/hooks/use-view-preferences';
import { filterServices, parseQuery, sortServices, type PaletteSort } from './palette-search';
import type { ServiceStatus } from '@/lib/services';
import { openAddress } from '@/lib/service-links';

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
  // The dialog paints before its rows: with hundreds of services, drawing both at once keeps the
  // key press waiting. All rows arrive together, so the first one is still the highlighted one.
  const listed = useDeferredValue(open, false);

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
  const firstDownService = useMemo(
    () =>
      services.find(
        (item) => statuses[item.id]?.status === 'unavailable' && !blockedIds.has(item.id),
      ) ?? null,
    [services, statuses, blockedIds],
  );
  const copyServiceUrl = (service: Service) => run(() => copyPaletteServiceUrl(service));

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
  /** Set when a result closed the palette, as opposed to Escape or a click outside. */
  const chosen = useRef(false);
  const run = (action: () => void) => {
    chosen.current = true;
    changeOpen(false);
    action();
  };
  const openService = (service: Service) =>
    run(() => {
      remember(service.id);
      openAddress(
        service.url,
        service.openTarget === 'same-tab' ? 'same-tab' : 'new-tab',
        service.id,
      );
    });
  const openLink = (service: Service, link: ServiceLink) =>
    run(() => {
      remember(service.id);
      openAddress(link.url, linkOpenTarget(service, link), service.id);
    });
  const goToCard = (service: Service) =>
    run(() => {
      remember(service.id);
      onGoToCard(service);
    });

  const renderLinks = (service: Service) => (
    <PaletteLinkItems
      key={`links-${service.id}`}
      service={service}
      searching={Boolean(parsed.text)}
      onOpen={openLink}
    />
  );

  const renderService = (service: Service, prefix: 'service' | 'recent') => {
    const state = statuses[service.id]?.status ?? 'unknown';
    return (
      <PaletteServiceItem
        key={`${prefix}-${service.id}`}
        service={service}
        prefix={prefix}
        state={state}
        blocked={blockedIds.has(service.id) && state !== 'available'}
        where={pageName?.(service)}
        onOpen={openService}
        onGoToCard={goToCard}
      />
    );
  };

  return {
    open,
    listed,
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
    firstDownService,
    bang,
    searchUrl,
    changeOpen,
    chosenRef: chosen,
    run,
    goToCard,
    copyServiceUrl,
    renderLinks,
    renderService,
  };
}
