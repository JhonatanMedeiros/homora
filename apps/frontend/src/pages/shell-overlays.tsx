import { useImperativeHandle, useState, type Dispatch, type Ref, type SetStateAction } from 'react';
import { CommandPalette } from '@/features/shell/palette/index';
import { ShortcutsDialog } from '@/features/shell/shortcuts-dialog';
import { useShortcuts } from '@/features/shell/use-shortcuts';
import { useShortcutsPreference } from '@/hooks/use-shortcuts-preference';
import { useTheme } from '@/hooks/use-theme';
import type { NavId } from '@/features/shell/app-nav';
import type { FocusRequest } from './services-page';
import { ThemeStudioOverlay } from './theme-studio-overlay';
import type { useShellState } from './use-shell-state';

type Shell = ReturnType<typeof useShellState>;

export type ShellOverlaysHandle = { openPalette: () => void };

/**
 * The command palette, the shortcut help and the keys that drive them. A component, so opening
 * one redraws it and not the page behind.
 */
export function ShellOverlays({
  ref,
  data,
  browse,
  viewPrefs,
  tab,
  detail,
  valid,
  paged,
  go,
  navigate,
  addService,
  setFocusRequest,
  onLogout,
}: Pick<Shell, 'data' | 'browse' | 'viewPrefs'> & {
  ref: Ref<ShellOverlaysHandle>;
  tab: string;
  detail: boolean;
  valid: boolean;
  paged: boolean;
  go: (id: NavId) => void;
  navigate: (path: string, replace?: boolean, state?: unknown) => void;
  addService: () => void;
  setFocusRequest: Dispatch<SetStateAction<FocusRequest | null>>;
  onLogout: () => void;
}) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [shortcutsEnabled] = useShortcutsPreference();
  const { toggleTheme } = useTheme();
  useImperativeHandle(ref, () => ({ openPalette: () => setPaletteOpen(true) }), []);
  useShortcuts({
    enabled: shortcutsEnabled,
    // Where services are shown; the form is a dialog and blocks the keys itself.
    canCreateService: valid && (tab === 'home' || tab === 'services'),
    onTogglePalette: () => setPaletteOpen((open) => !open),
    onOpenPalette: () => setPaletteOpen(true),
    onOpenHelp: () => setHelpOpen(true),
    onGo: go,
    onNewService: addService,
    onShowProblems: () => {
      browse.setStatusFilter('down');
      if (viewPrefs.arrange !== 'group') viewPrefs.setArrange('group');
      navigate('/services');
    },
    onGoPage: (index) => {
      const page = data.pages[index];
      if (!paged || !page) return false;
      data.selectPage(page.id);
      return true;
    },
  });
  return (
    <>
      <ThemeStudioOverlay data={data} viewPrefs={viewPrefs} />
      <ShortcutsDialog
        open={helpOpen}
        onOpenChange={setHelpOpen}
        singleKeysEnabled={shortcutsEnabled}
      />
      <CommandPalette
        shortcutsEnabled={shortcutsEnabled}
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        services={data.services}
        statuses={data.statuses}
        blockedIds={data.blockedIds}
        onShowMap={() => go('map')}
        onAddService={addService}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
        onPin={data.pin}
        onOpenHelp={() => setHelpOpen(true)}
        onLogout={onLogout}
        pages={data.pages}
        onSelectPage={(id) =>
          data.selectPage(id, tab === 'home' || tab === 'services' ? undefined : '/')
        }
        pageName={(service) =>
          data.pages.length > 1
            ? data.pages.find((page) => page.id === data.pageIdOf(service.category))?.name
            : undefined
        }
        onGoToCard={(service) => {
          // The card only exists in the Services view, arranged by group.
          if (viewPrefs.arrange !== 'group') viewPrefs.setArrange('group');
          data.selectPage(
            data.pageIdOf(service.category),
            tab !== 'services' || detail ? '/services' : undefined,
          );
          setFocusRequest((previous) => ({ id: service.id, nonce: (previous?.nonce ?? 0) + 1 }));
        }}
        view={viewPrefs.view}
        onViewChange={viewPrefs.setView}
        showDescriptions={viewPrefs.showDescriptions}
        onShowDescriptionsChange={viewPrefs.setShowDescriptions}
      />
    </>
  );
}
