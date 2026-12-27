/** The light beside the words; an old or unjudged answer is a ring, never a colour. */
import type { ConnectivityReference } from '@homora/widgets';

const dot: Partial<Record<ConnectivityReference['state'], string>> = {
  ok: 'bg-success',
  degraded: 'bg-warning',
  down: 'bg-destructive',
  maintenance: 'bg-info',
};
const hollow = 'ring-[1.5px] ring-muted-foreground ring-inset';

export const referenceDot = (item: ConnectivityReference) =>
  item.stale ? hollow : (dot[item.state] ?? hollow);
