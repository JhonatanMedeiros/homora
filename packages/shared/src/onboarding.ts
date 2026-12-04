/**
 * The Getting started checklist. Each step is done when the instance's own state says so, never
 * because someone ticked it, so an upgraded installation starts with what it already has.
 */
export const ONBOARDING_STEPS = [
  { id: 'service', level: 'essential' },
  { id: 'checked', level: 'essential' },
  { id: 'notifications', level: 'recommended' },
  { id: 'sign-in', level: 'recommended' },
  { id: 'connection', level: 'optional' },
  { id: 'device', level: 'optional' },
  { id: 'agent', level: 'optional' },
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number]['id'];
export type OnboardingLevel = (typeof ONBOARDING_STEPS)[number]['level'];

export type OnboardingState = {
  dismissed: boolean;
  steps: { id: OnboardingStepId; level: OnboardingLevel; done: boolean; skipped: boolean }[];
};

/** Only the optional steps can be marked as not used. */
export const SKIPPABLE_STEPS: readonly OnboardingStepId[] = ONBOARDING_STEPS.filter(
  (step) => step.level === 'optional',
).map((step) => step.id);

export const isOnboardingStepId = (value: unknown): value is OnboardingStepId =>
  ONBOARDING_STEPS.some((step) => step.id === value);
