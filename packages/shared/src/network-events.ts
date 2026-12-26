/** Vocabulary and bounds of what changed on the network over time. */

/** What an event is about, as the events screen filters it. */
export const NETWORK_EVENT_CATEGORIES = [
  'presence',
  'access-point',
  'connectivity',
  'incidents',
  'internet',
] as const;
export type NetworkEventCategory = (typeof NETWORK_EVENT_CATEGORIES)[number];

/**
 * Categories that list only what Homora's monitoring recorded, so nothing about network sources,
 * their readings included, belongs in them. `internet` is the external connectivity references.
 */
export const isIncidentCategory = (category: NetworkEventCategory | undefined) =>
  category === 'incidents' || category === 'internet';

export const NETWORK_EVENT_PERIODS = ['24h', '7d', '30d'] as const;
export type NetworkEventPeriod = (typeof NETWORK_EVENT_PERIODS)[number];

/** `intermittent` is several opposite changes close together, kept as one. */
export const NETWORK_EVENT_KINDS = [
  'connected',
  'left',
  'intermittent',
  'roamed',
  'ap-offline',
  'ap-online',
  'ap-intermittent',
] as const;
export type NetworkEventKind = (typeof NETWORK_EVENT_KINDS)[number];

export const NETWORK_EVENT_LIMITS = {
  /** Two readings further apart than this are not compared: what happened between is unknown. */
  maxGapSeconds: 150,
  /** An opposite change within this time of the last one is the same event. */
  flapSeconds: 600,
  /** Changes of one client are identifiable history (ADR 0073). */
  clientHistoryMs: 24 * 60 * 60 * 1000,
  /** When a source was read, and its access points, name no client. */
  sourceHistoryMs: 30 * 24 * 60 * 60 * 1000,
  pageSize: 50,
  maxEntries: 500,
} as const;
