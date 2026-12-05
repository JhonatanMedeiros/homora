import { useEffect, useSyncExternalStore } from 'react';
import type { OnboardingState, OnboardingStepId } from '@homora/shared';
import { onboarding } from '@homora/contracts';
import { t } from '@/i18n';
import { api, explained } from '@/lib/api-client';

// Shared by the Home card and the Settings switch, so hiding in one shows at once in the other.
let state: OnboardingState | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const publish = (next: OnboardingState) => {
  state = next;
  for (const listener of listeners) listener();
};

export async function refreshOnboarding() {
  try {
    publish(await api.request(onboarding.read));
  } catch {
    // The checklist is a convenience: when it cannot load, the Home simply goes without it.
  }
}

async function save(change: { dismissed?: boolean; skipped?: OnboardingStepId[] }) {
  publish(
    await explained(api.request(onboarding.save, { body: change }), t('onboarding.saveError')),
  );
}

/** The checklist state, fetched again each time a screen that shows it opens. */
export function useOnboarding() {
  const current = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    void refreshOnboarding();
  }, []);
  const skipped = current?.steps.filter((step) => step.skipped).map((step) => step.id) ?? [];
  return {
    state: current,
    setDismissed: (dismissed: boolean) => save({ dismissed }),
    setSkipped: (id: OnboardingStepId, value: boolean) =>
      save({ skipped: value ? [...skipped, id] : skipped.filter((item) => item !== id) }),
  };
}

/** Where each step is done. */
export const ONBOARDING_PATHS: Record<OnboardingStepId, string> = {
  service: '/manage/services/new',
  checked: '/services',
  notifications: '/manage/settings/alerts',
  'sign-in': '/account',
  connection: '/manage/integrations',
  device: '/manage/settings/devices',
  agent: '/manage/agents',
};

/** Shown until it is hidden or every step is done or skipped. */
export function shouldShowOnboarding(value: OnboardingState | null): value is OnboardingState {
  return Boolean(value && !value.dismissed && value.steps.some((s) => !s.done && !s.skipped));
}
