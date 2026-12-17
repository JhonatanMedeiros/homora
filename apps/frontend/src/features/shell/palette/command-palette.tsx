import { useEffect, useLayoutEffect, useRef } from 'react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandList,
} from '@homora/ui/command';
import { Kbd } from '@homora/ui/kbd';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { AI_DESTINATIONS } from '@/hooks/use-ai-search-preferences';
import { buildSearchUrl } from '@/lib/web-search';
import { t } from '@/i18n/index';
import { parseQuery, score } from './palette-search';
import { CommandPaletteCommands } from './command-palette-commands';

import { useCommandPalette, Props, SORTS, itemService } from './use-command-palette';

export function CommandPalette(props: Props) {
  const {
    open,
    listed,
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
    chosenRef,
    run,
    goToCard,
    copyServiceUrl,
    renderLinks,
    renderService,
  } = useCommandPalette(props);
  // Where the keyboard was and the address when the palette opened, read before the dialog moves focus into it.
  const openerRef = useRef<HTMLElement | null>(null);
  const openedAt = useRef('');
  useLayoutEffect(() => {
    if (!open) return;
    chosenRef.current = false;
    openedAt.current = window.location.href;
    const active = document.activeElement;
    openerRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
  }, [open, chosenRef]);
  /**
   * Focus goes back to where it was unless something took it already (a card, a dialog) or the
   * result moved to another screen, whose content is the fallback.
   */
  const settleFocus = () => {
    const active = document.activeElement;
    if (active && active !== document.body) return;
    if (window.location.href === openedAt.current && openerRef.current?.isConnected) {
      openerRef.current.focus();
      return;
    }
    if (chosenRef.current) document.querySelector<HTMLElement>('#content')?.focus();
  };
  // The dialog reports its closing after this component may be gone (a screen change, a test):
  // a late answer must not move focus on a page that has nothing to do with it any more.
  const mounted = useRef(true);
  const frame = useRef(0);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelAnimationFrame(frame.current);
    };
  }, []);
  const restoreFocus = (event: Event) => {
    event.preventDefault();
    if (!mounted.current) return;
    // A chosen result may still be rendering its destination, so give it a frame.
    if (chosenRef.current) {
      frame.current = requestAnimationFrame(() => {
        if (mounted.current) settleFocus();
      });
    } else settleFocus();
  };
  return (
    <CommandDialog
      open={open}
      onOpenChange={changeOpen}
      onCloseAutoFocus={restoreFocus}
      title={t('palette.title')}
      description={t('palette.placeholder')}
      showCloseButton={false}
      commandProps={{
        value: highlighted,
        onValueChange: setHighlighted,
        // Prefixes are removed before ranking. With a custom sort every match ties, so the DOM order wins.
        filter: (value, query, keywords) => {
          const text = parseQuery(query).text;
          // An extra address ranks exactly like its service when the service matches (so it stays
          // right under it, DOM order breaking the tie), and by its own text otherwise.
          const found = value.startsWith('extra-')
            ? score(
                `service-${/^extra-(\d+)-/.exec(value)?.[1] ?? ''} ${keywords?.[0] ?? ''}`,
                text,
              ) || score(keywords?.[1] ?? '', text)
            : score(`${value} ${keywords?.join(' ') ?? ''}`, text);
          return sort === 'relevance' || !found ? found : 1;
        },
        onKeyDown: (event) => {
          if (event.key !== 'Enter' || (!event.shiftKey && !event.altKey)) return;
          const id = itemService(highlighted);
          const service = id && services.find((item) => item.id === Number(id));
          if (!service) return;
          // Stops cmdk from also running the item's default action (open the service).
          event.preventDefault();
          if (event.altKey) copyServiceUrl(service);
          else goToCard(service);
        },
      }}
    >
      <CommandInput
        placeholder={t('palette.placeholder')}
        value={search}
        onValueChange={setSearch}
      />
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <span className="font-mono text-xs text-muted-foreground">{t('palette.sort')}</span>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={sort}
          onValueChange={(value) => {
            const next = SORTS.find((item) => item.id === value);
            if (next) setSort(next.id);
          }}
          aria-label={t('palette.sort')}
        >
          {SORTS.map((item) => (
            <ToggleGroupItem key={item.id} value={item.id} className="px-2.5 text-xs">
              {t(item.label)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <CommandList>
        {listed && (
          <>
            <CommandEmpty>{t('palette.empty')}</CommandEmpty>
            {showRecent && (
              <CommandGroup heading={t('palette.recent')}>
                {recentServices.map((service) => renderService(service, 'recent'))}
              </CommandGroup>
            )}
            {visible.length > 0 && (
              <CommandGroup heading={t('palette.services')}>
                {visible.flatMap((service) => [
                  renderService(service, 'service'),
                  renderLinks(service),
                ])}
              </CommandGroup>
            )}
            <CommandPaletteCommands
              state={{
                showCommands,
                firstDownService,
                shortcutsEnabled,
                view,
                showDescriptions,
                searchUrl,
                searchText: bang ? bang.text : parsed.text,
                searchEngine:
                  bang?.label ??
                  (webSearch.engine === 'custom'
                    ? t('settings.ui.webSearchCustom')
                    : webSearch.engine === 'duckduckgo'
                      ? 'DuckDuckGo'
                      : webSearch.engine === 'google'
                        ? 'Google'
                        : webSearch.engine === 'brave'
                          ? 'Brave'
                          : 'Bing'),
                aiDestinations:
                  ai.enabled && parsed.text
                    ? [...AI_DESTINATIONS]
                        .sort(
                          (a, b) =>
                            Number(b.id === ai.destination) - Number(a.id === ai.destination),
                        )
                        .map((item) =>
                          Object.assign({}, item, {
                            url: buildSearchUrl(item.template, parsed.text),
                          }),
                        )
                    : [],
                aiText: parsed.text,
              }}
              actions={{
                run,
                onNavigate,
                onAddService,
                onShowMap,
                onViewChange,
                onShowDescriptionsChange,
                onToggleTheme,
              }}
            />
          </>
        )}
      </CommandList>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t px-3 py-2 text-xs text-muted-foreground">
        <span className="font-mono">{t('palette.filters')}</span>
        <span className="hidden items-center gap-1.5 md:flex">
          <Kbd>↵</Kbd> {t('palette.hintOpen')}
          <Kbd>⇧ ↵</Kbd> {t('palette.hintCard')}
          <Kbd>Alt ↵</Kbd> {t('palette.hintCopy')}
        </span>
      </div>
    </CommandDialog>
  );
}
