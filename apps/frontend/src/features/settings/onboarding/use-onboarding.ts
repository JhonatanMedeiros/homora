import { useEffect, useSyncExternalStore } from 'react';
import type { OnboardingState, OnboardingStepId } from '@homora/shared';
import { onboarding } from '@homora/contracts';
import { t } from '@/i18n';
import { api, explained } from '@/lib/api-client';

// Shared by the Home card and the Settings switch, so hiding in one shows at once in the other.
let state: OnboardingState | null = null;
/** True once the first read answered or failed. */
let settled = false;
let reading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const notify = () => {
  for (const listener of listeners) listener();
};
const publish = (next: OnboardingState) => {
  state = next;
  settled = true;
  notify();
};

async function read() {
  try {
    publish(await api.request(onboarding.read));
  } catch {
    // The checklist is a convenience: when it cannot load, the Home simply goes without it.
    settled = true;
    notify();
  } finally {
    reading = null;
  }
}

/** Screens that open together share one request. */
export function refreshOnboarding() {
  reading ??= read();
  return reading;
}

async function save(change: { dismissed?: boolean; skipped?: OnboardingStepId[] }) {
  publish(
    await explained(api.request(onboarding.save, { body: change }), t('onboarding.saveError')),
  );
}

/**
 * The checklist state, fetched again each time a screen that shows it opens. A part of a screen
 * that already did so passes `reuse`.
 */
export function useOnboarding({ reuse = false } = {}) {
  const current = useSyncExternalStore(subscribe, () => state);
  const known = useSyncExternalStore(subscribe, () => settled);
  useEffect(() => {
    if (!reuse || !state) void refreshOnboarding();
  }, [reuse]);
  const skipped = current?.steps.filter((step) => step.skipped).map((step) => step.id) ?? [];
  return {
    state: current,
    settled: known,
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
