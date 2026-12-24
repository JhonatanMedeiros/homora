import { useDeferredValue, useMemo, useRef, useState } from 'react';
import type { Service, ServiceLink } from '@homora/shared';
import { useRecentServices } from '../use-recent-services';
import { filterServices, parseQuery, sortServices, type PaletteSort } from './palette-search';
import type { PaletteCommand } from './palette-commands';
import { copyPaletteAddress, openLinkAddress, openServiceAddress } from './palette-open';
import type { PalettePage, Props } from './palette-types';
import { useEntityResults } from './use-entity-results';
import { usePaletteCommands } from './use-palette-commands';
import { useWebQuery } from './use-web-query';

export type { PalettePage, Props };

/** The state and actions of CommandPalette. */
export function useCommandPalette(props: Props) {
  const { open, onOpenChange, services, statuses, blockedIds } = props;
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<PaletteSort>('relevance');
  const [highlighted, setHighlighted] = useState('');
  const [page, setPage] = useState<PalettePage | null>(null);
  /** What was typed before entering a step, to bring it back. */
  const rootSearch = useRef('');
  const { recent, remember } = useRecentServices();
  // The dialog paints before its rows: with hundreds of services, drawing both at once keeps the
  // key press waiting. All rows arrive together, so the first one is still the highlighted one.
  const listed = useDeferredValue(open, false);

  const parsed = useMemo(() => parseQuery(search), [search]);
  const visible = useMemo(
    () =>
      parsed.mode === 'all'
        ? sortServices(filterServices(services, statuses, blockedIds, parsed), statuses, sort)
        : [],
    [services, statuses, blockedIds, parsed, sort],
  );
  const commands = usePaletteCommands(props);
  // With a status or group prefix the person is listing services, not looking for commands.
  const showCommands = !parsed.filtered && parsed.mode !== 'inventory';
  /** A typed query (or `>`) also reaches the commands the empty palette keeps out of the way. */
  const searching = Boolean(parsed.text) || parsed.mode === 'commands';
  // Recents are a shortcut for the empty palette; once the person types they are just noise.
  const recentItems = search.trim()
    ? []
    : recent.flatMap<Service | PaletteCommand>((entry) => {
        const found =
          typeof entry === 'number'
            ? services.find((service) => service.id === entry)
            : commands.find((command) => `cmd:${command.id}` === entry);
        return found ? [found] : [];
      });

  const entities = useEntityResults(
    parsed.text,
    parsed.filtered || parsed.mode === 'commands' || page ? 'none' : parsed.mode,
  );
  // Only the free text the person typed: prefixes (status:, group:) never leave the browser.
  const web = useWebQuery(parsed.mode === 'all' ? parsed.text : '');

  const reset = () => {
    setSearch('');
    setHighlighted('');
    setPage(null);
  };
  const changeOpen = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };
  const enter = (next: PalettePage) => {
    rootSearch.current = search;
    setSearch('');
    setHighlighted('');
    setPage(next);
  };
  const back = () => {
    setSearch(rootSearch.current);
    setHighlighted('');
    setPage(null);
  };
  /** Set when a result closed the palette, as opposed to Escape or a click outside. */
  const chosenRef = useRef(false);
  const run = (action: () => void) => {
    chosenRef.current = true;
    changeOpen(false);
    action();
  };
  const selectCommand = (command: PaletteCommand) => {
    if (command.opens) return enter({ kind: 'list', list: command.opens });
    run(() => {
      if (command.id !== 'logout') remember(`cmd:${command.id}`);
      command.run?.();
    });
  };
  const openService = (service: Service) =>
    run(() => {
      remember(service.id);
      openServiceAddress(service);
    });
  const openLink = (service: Service, link: ServiceLink) =>
    run(() => {
      remember(service.id);
      openLinkAddress(service, link);
    });
  const goToCard = (service: Service) =>
    run(() => {
      remember(service.id);
      props.onGoToCard(service);
    });
  const copy = (url: string) => run(() => copyPaletteAddress(url));

  return {
    listed,
    search,
    setSearch,
    sort,
    setSort,
    highlighted,
    setHighlighted,
    page,
    enter,
    back,
    reset,
    parsed,
    visible,
    commands,
    showCommands,
    searching,
    recentItems,
    entities,
    ...web,
    changeOpen,
    chosenRef,
    run,
    selectCommand,
    openService,
    openLink,
    goToCard,
    copy,
  };
}
