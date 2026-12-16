import type { PageWidget } from '@homora/contracts';
import type { CardWidgetState } from '@/features/workspace/widgets/use-card-widgets';
import type { TvHost } from '../data/index';
import type { TvView } from '../profiles/index';
import type { TvProfile } from '../profiles/index';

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
