/**
 * The guide of the Network page. Like Getting started, a step is done when the instance's own
 * state says so, never because someone ticked it.
 */
export const NETWORK_GUIDE_STEPS = [
  'internet',
  'source',
  'devices',
  'names',
  'entry',
  'house',
] as const;
export type NetworkGuideStepId = (typeof NETWORK_GUIDE_STEPS)[number];
