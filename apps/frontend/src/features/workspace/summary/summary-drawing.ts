import type { SummaryConfig } from '@homora/widgets/summary';
import type { Context } from './summary-content';
import type { Scoped } from './scope';

/** What a Summary widget is drawn from: the shared context and the scope it was narrowed to. */
export type Drawing = Context &
  Scoped & {
    config: SummaryConfig;
    /** Whether the widget keeps a piece of information on screen. */
    shows: (field: string) => boolean;
  };
