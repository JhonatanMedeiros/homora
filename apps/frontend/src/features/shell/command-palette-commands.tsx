import {
  FileDown,
  Grid3x3,
  Table2,
  LayoutGrid,
  LayoutList,
  Moon,
  Palette,
  Plus,
  Rows3,
  Search,
  Sparkles,
  ExternalLink,
  Settings2,
  Tv,
} from 'lucide-react';
import { CommandGroup, CommandItem, CommandSeparator, CommandShortcut } from '@homora/ui/command';
import { Kbd } from '@homora/ui/kbd';
import { navItems, navPath } from './app-nav';
import { chordFor } from './shortcuts';
import { settingsPath } from '@/features/settings/sections';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { openThemeStudio } from '@/features/settings/studio/studio-store';
import { ToolboxCommands } from './toolbox-commands';
import { TV_PATH } from '@/lib/tv-route';
import type { View } from '@/hooks/use-view-preferences';
import { t } from '@/i18n';

type Props = {
  state: {
    showCommands: boolean;
    shortcutsEnabled: boolean;
    view: View;
    showDescriptions: boolean;
    searchUrl: string | null;
    searchText: string;
    /** Set when a bang picked the engine (`!g text`). */
    searchEngine?: string;
    aiDestinations: { id: string; label: string; url: string | null }[];
    aiText: string;
  };
  actions: {
    run: (action: () => void) => void;
    onNavigate: (path: string) => void;
    onAddService: () => void;
    onShowMap: () => void;
    onViewChange: (view: View) => void;
    onShowDescriptionsChange: (show: boolean) => void;
    onToggleTheme: () => void;
  };
};

function ShortcutHint({ keys }: { keys?: string[] }) {
  if (!keys) return null;
  return (
    <span className="ml-auto hidden items-center gap-1 md:flex" aria-hidden="true">
      {keys.map((key) => (
        <Kbd key={key}>{key}</Kbd>
      ))}
    </span>
  );
}

/** Navigation, common actions, and optional web search inside the palette. */
export function CommandPaletteCommands({ state, actions }: Props) {
  const {
    showCommands,
    shortcutsEnabled,
    view,
    showDescriptions,
    searchUrl,
    searchText,
    searchEngine,
    aiDestinations,
    aiText,
  } = state;
  const {
    run,
    onNavigate,
    onAddService,
    onShowMap,
    onViewChange,
    onShowDescriptionsChange,
    onToggleTheme,
  } = actions;

  return (
    <>
      {showCommands && (
        <>
          <CommandSeparator />
          <CommandGroup heading={t('palette.navigate')}>
            {navItems.map((item) => (
              <CommandItem
                key={item.id}
                value={t(item.label)}
                onSelect={() =>
                  run(() => (item.id === 'map' ? onShowMap() : onNavigate(navPath(item.id))))
                }
              >
                <item.icon />
                {t(item.label)}
                {shortcutsEnabled && item.id !== 'map' && <ShortcutHint keys={chordFor(item.id)} />}
              </CommandItem>
            ))}
            {!isPlaygroundMode() && (
              <>
                <CommandItem
                  value={t('palette.importExport')}
                  onSelect={() => run(() => onNavigate(settingsPath('backup')))}
                >
                  <FileDown />
                  {t('palette.importExport')}
                </CommandItem>
                <CommandItem
                  value={t('nav.account')}
                  onSelect={() => run(() => onNavigate(navPath('account')))}
                >
                  <Settings2 />
                  {t('nav.account')}
                </CommandItem>
              </>
            )}
            <CommandItem value={t('tv.title')} onSelect={() => run(() => onNavigate(TV_PATH))}>
              <Tv />
              {t('tv.title')}
            </CommandItem>
          </CommandGroup>
          <ToolboxCommands run={run} onNavigate={onNavigate} />
          <CommandGroup heading={t('palette.actions')}>
            <CommandItem onSelect={() => run(onAddService)}>
              <Plus />
              {t('page.add')}
            </CommandItem>
            <CommandItem onSelect={() => run(() => onViewChange('tiles'))}>
              <Rows3 />
              {t('palette.viewCompact')}
              {view === 'tiles' && <CommandShortcut>{t('palette.current')}</CommandShortcut>}
            </CommandItem>
            <CommandItem onSelect={() => run(() => onViewChange('list'))}>
              <LayoutList />
              {t('palette.viewList')}
              {view === 'list' && <CommandShortcut>{t('palette.current')}</CommandShortcut>}
            </CommandItem>
            <CommandItem onSelect={() => run(() => onViewChange('cards'))}>
              <LayoutGrid />
              {t('palette.viewCards')}
              {view === 'cards' && <CommandShortcut>{t('palette.current')}</CommandShortcut>}
            </CommandItem>
            <CommandItem onSelect={() => run(() => onViewChange('grid'))}>
              <Grid3x3 />
              {t('palette.viewGrid')}
              {view === 'grid' && <CommandShortcut>{t('palette.current')}</CommandShortcut>}
            </CommandItem>
            <CommandItem onSelect={() => run(() => onViewChange('table'))}>
              <Table2 />
              {t('palette.viewTable')}
              {view === 'table' && <CommandShortcut>{t('palette.current')}</CommandShortcut>}
            </CommandItem>
            {view === 'cards' && (
              <CommandItem onSelect={() => run(() => onShowDescriptionsChange(!showDescriptions))}>
                <LayoutGrid />
                {showDescriptions ? t('view.hideDescriptions') : t('view.showDescriptions')}
              </CommandItem>
            )}
            <CommandItem onSelect={() => run(onToggleTheme)}>
              <Moon />
              {t('palette.theme')}
            </CommandItem>
            {!isPlaygroundMode() && (
              <CommandItem onSelect={() => run(openThemeStudio)}>
                <Palette />
                {t('studio.open')}
              </CommandItem>
            )}
          </CommandGroup>
        </>
      )}
      {!isPlaygroundMode() && searchUrl && (
        <CommandGroup forceMount heading={t('settings.ui.webSearch')}>
          {/* Always listed: it is an action to take with the query, not a result match. */}
          <CommandItem
            forceMount
            value="web-search"
            onSelect={() => run(() => window.open(searchUrl, '_blank', 'noopener,noreferrer'))}
          >
            <Search />
            <span className="min-w-0 flex-1 truncate">
              {searchEngine
                ? t('palette.webSearchWith', { engine: searchEngine, text: searchText })
                : t('palette.webSearch', { text: searchText })}
            </span>
            <ExternalLink aria-hidden="true" />
          </CommandItem>
        </CommandGroup>
      )}
      {!isPlaygroundMode() && aiDestinations.length > 0 && (
        <CommandGroup forceMount heading={t('palette.askAi')}>
          {aiDestinations.map(
            (item) =>
              item.url && (
                <CommandItem
                  key={item.id}
                  forceMount
                  value={`ai-${item.id}`}
                  onSelect={() =>
                    run(() => window.open(item.url!, '_blank', 'noopener,noreferrer'))
                  }
                >
                  <Sparkles />
                  <span className="min-w-0 flex-1 truncate">
                    {t('palette.askAiWith', { engine: item.label, text: aiText })}
                  </span>
                  <ExternalLink aria-hidden="true" />
                </CommandItem>
              ),
          )}
        </CommandGroup>
      )}
    </>
  );
}
