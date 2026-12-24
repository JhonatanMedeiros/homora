import type { Page, Service } from '@homora/shared';
import type { View } from '@/hooks/use-view-preferences';
import type { ServiceStatus } from '@/lib/services';
import type { OptionList } from './palette-commands';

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
  /** Navigates inside the app; `state` hands the destination what was chosen here. */
  onNavigate: (path: string, replace?: boolean, state?: unknown) => void;
  /** Closes the palette and scrolls to the service's card on the dashboard. */
  onGoToCard: (service: Service) => void;
  onPin: (id: number, pinned: boolean) => Promise<boolean>;
  onOpenHelp: () => void;
  onLogout: () => void;
  pages: Page[];
  onSelectPage: (id: number) => void;
  /** Name of the page a service's group is on; undefined with a single page. */
  pageName?: (service: Service) => string | undefined;
  view: View;
  onViewChange: (view: View) => void;
  showDescriptions: boolean;
  onShowDescriptionsChange: (show: boolean) => void;
  /** Shows the `g` + letter hints on the navigation rows. */
  shortcutsEnabled?: boolean;
};

/** A step inside the palette: what to do with one service, or a list to choose from. */
export type PalettePage =
  | { kind: 'service'; id: number }
  | { kind: 'list'; list: OptionList | 'group' };
