import { useOutletContext } from 'react-router';
import type { Tab } from '@/features/shell/app-nav';
import type { useServices } from '@/features/catalog/use-services';
import type { BrowseState } from '@/features/workspace/filters/index';
import type { useProfile } from '@/features/settings/account/index';
import type { FocusRequest } from '@/pages/services-page';

/** Where the shell is: the section the navigation marks, and whether the route names a real place. */
export type ShellPlace = { tab: Tab; detail: boolean; valid: boolean };

/** What the shell shares with the page inside it. */
export type ShellContext = {
  /** An agent token shown once, kept while its dialog is open. */
  token: string;
  setToken: (token: string) => void;
  data: ReturnType<typeof useServices>;
  browse: BrowseState;
  /** Moves within the shell, carrying the browse filters between the views that show cards. */
  navigate: (path: string, replace?: boolean, state?: unknown) => void;
  addService: () => void;
  /** The map is an arrangement of Services, so only the shell can open it. */
  openMap: () => void;
  focusRequest: FocusRequest | null;
  clearFocusRequest: () => void;
  profile: ReturnType<typeof useProfile>;
};

/** The page inside the shell reads the services, the browse filters and the profile from here. */
export const useShell = () => useOutletContext<ShellContext>();
