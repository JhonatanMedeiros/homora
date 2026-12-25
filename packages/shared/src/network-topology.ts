/** Vocabulary of the network topology: what is joined to what, and on whose word. */

export const TOPOLOGY_VIEWS = ['physical', 'logical', 'services'] as const;
export type TopologyView = (typeof TOPOLOGY_VIEWS)[number];

/** How a person says two records are joined. */
export const TOPOLOGY_MEDIA = ['cable', 'wireless', 'virtual', 'other'] as const;
export type TopologyMedium = (typeof TOPOLOGY_MEDIA)[number];

export const TOPOLOGY_NODE_KINDS = [
  'device',
  'equipment',
  'access-point',
  'subnet',
  'vlan',
  'service',
  /** Drawn only once a person says where the internet enters; never worked out. */
  'internet',
] as const;
export type TopologyNodeKind = (typeof TOPOLOGY_NODE_KINDS)[number];

/** A link reads from its `from` node to its `to` node: "A runs on B", "A depends on B". */
export const TOPOLOGY_LINK_KINDS = [
  ...TOPOLOGY_MEDIA,
  'runs-on',
  'address',
  'member',
  'part-of',
  'depends-on',
  'linked-service',
  /** The internet enters at the `from` record. */
  'internet',
] as const;
export type TopologyLinkKind = (typeof TOPOLOGY_LINK_KINDS)[number];

/** Where a link is recorded. Only `manual-link` is stored by the topology itself. */
export const TOPOLOGY_ORIGINS = [
  'manual-link',
  'device-host',
  'address-plan',
  'service-record',
  'source',
] as const;
export type TopologyOrigin = (typeof TOPOLOGY_ORIGINS)[number];

/**
 * `confirmed` was recorded by a person, `observed` is what a source reports, and `derived` was
 * worked out by Homora from an address a source reported. Neither of the last two is confirmed.
 */
export const TOPOLOGY_CONFIRMATIONS = ['confirmed', 'observed', 'derived'] as const;
export type TopologyConfirmation = (typeof TOPOLOGY_CONFIRMATIONS)[number];

/** Disagreements shown for a person to judge; none removes or merges a link. */
export const TOPOLOGY_CONFLICTS = ['sources-disagree', 'differs-from-record', 'loop'] as const;
export type TopologyConflict = (typeof TOPOLOGY_CONFLICTS)[number];

export const TOPOLOGY_NODE_STATUSES = ['online', 'offline', 'stale', 'unknown'] as const;
export type TopologyNodeStatus = (typeof TOPOLOGY_NODE_STATUSES)[number];

export const TOPOLOGY_SOURCE_STATES = ['off', 'waiting', 'current', 'stale', 'failed'] as const;
export type TopologySourceState = (typeof TOPOLOGY_SOURCE_STATES)[number];

export const TOPOLOGY_LIMITS = {
  /** Manual links in force at once. */
  links: 2000,
  /** Ended manual links kept; the oldest go first. */
  endedKept: 2000,
  /** Ended manual links listed, newest first. */
  endedShown: 50,
  /** More nodes than this are listed and not drawn, until a search narrows them. */
  drawnNodes: 150,
} as const;
