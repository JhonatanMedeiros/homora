/**
 * Vocabulary of the failure impact report: what is failing, what it rests on and what speaks for
 * and against each likely cause. Nodes, relations and states are deliberately few, so a later
 * device projection can carry them as they are.
 */

export const IMPACT_NODE_TYPES = [
  'service',
  'probe',
  'heartbeat',
  'equipment',
  'internet',
  'local-network',
] as const;
export type ImpactNodeType = (typeof IMPACT_NODE_TYPES)[number];

/** During the failure. `held` is a check Homora could not judge (ADR 0059), never an outage. */
export const IMPACT_NODE_STATES = ['down', 'held', 'up', 'unknown'] as const;
export type ImpactNodeState = (typeof IMPACT_NODE_STATES)[number];

/** A step reads from what is affected towards what it rests on. */
export const IMPACT_RELATIONS = [
  'depends-on',
  'linked-to',
  'runs-on',
  'wireless',
  'reached-through',
] as const;
export type ImpactRelation = (typeof IMPACT_RELATIONS)[number];

export const IMPACT_CAUSE_KINDS = ['internet', 'local-network', 'equipment', 'dependency'] as const;
export type ImpactCauseKind = (typeof IMPACT_CAUSE_KINDS)[number];

/** Both are inferences. `probable` has direct evidence and nothing recorded against it. */
export const IMPACT_STRENGTHS = ['probable', 'possible'] as const;
export type ImpactStrength = (typeof IMPACT_STRENGTHS)[number];

export const IMPACT_SUPPORTS = [
  'reference-failed',
  'checks-held',
  'indicator-failed',
  'dependency-failed',
  // Also failing, but first seen after what rests on it.
  'dependency-failed-near',
  'failed-together',
] as const;
export type ImpactSupport = (typeof IMPACT_SUPPORTS)[number];

export const IMPACT_CONTRARY = [
  'reference-answered',
  'reference-recovered',
  'indicator-answered',
  'neighbor-answered',
] as const;
export type ImpactContrary = (typeof IMPACT_CONTRARY)[number];

export const IMPACT_UNKNOWNS = [
  'reference-stale',
  'reference-no-reading',
  'indicator-missing',
  'indicator-stale',
  'indicator-no-reading',
  'link-undated',
  'order-unclear',
  'loop',
] as const;
export type ImpactUnknown = (typeof IMPACT_UNKNOWNS)[number];

/** What the whole report cannot know. */
export const IMPACT_GAPS = [
  'unrecorded-relations',
  'no-references',
  'current-records',
  'outside-retention',
  'stale-failures',
  'stale-references',
  'stale-checks',
  'measurement-held',
  'truncated',
] as const;
export type ImpactGap = (typeof IMPACT_GAPS)[number];

export const IMPACT_LIMITS = {
  /** Failures that start within this time of each other are read as happening together. */
  togetherMs: 5 * 60_000,
  /** Failing monitors examined, newest first. */
  failures: 200,
  /** Relations followed from a failing monitor. */
  depth: 8,
  causes: 10,
  /** Affected and unexplained entries listed. */
  listed: 50,
  /** Healthy neighbours named as evidence against a cause; the rest are counted. */
  named: 3,
} as const;
