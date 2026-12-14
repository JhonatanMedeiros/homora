import type { PageWidget } from '@homora/contracts';
import type { CardWidgetState } from '@/features/workspace/widgets/use-card-widgets';
import type { TvHost } from '../hosts';
import type { TvView } from '../privacy';
import type { TvProfile } from '../profile';

export type ScreenProps = {
  view: TvView;
  profile: TvProfile;
  /** The figures are old: screens must not claim all is well. */
  stale: boolean;
  /** Hosts, guests and the monitors on them, already filtered for privacy. */
  hosts: TvHost[];
  /** Widgets of pages the profile allows. */
  widgets: PageWidget[];
  readings: Record<number, CardWidgetState>;
  now: number;
};
