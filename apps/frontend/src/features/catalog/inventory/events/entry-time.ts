import type { NetworkEventEntry } from '@homora/contracts';

/** Where an entry sits on the timeline; an open gap is dated by when it began. */
export const timeOf = (entry: NetworkEventEntry) => {
  if (entry.type === 'change') return entry.lastAt;
  return entry.type === 'gap' ? (entry.until ?? entry.at) : entry.at;
};
