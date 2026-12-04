import type { DatabaseSync } from 'node:sqlite';
import {
  ONBOARDING_STEPS,
  SKIPPABLE_STEPS,
  type OnboardingState,
  type OnboardingStepId,
} from '@homora/shared';

const KEY = 'onboarding';

type Stored = { dismissed: boolean; skipped: OnboardingStepId[] };

/** Each step asks whether at least one matching row exists. Probes have no card, so they do not count. */
const DONE: Record<OnboardingStepId, string> = {
  service: 'SELECT 1 FROM services LIMIT 1',
  checked: 'SELECT 1 FROM service_observations o JOIN services s ON s.id = o.service_id LIMIT 1',
  notifications: 'SELECT 1 FROM notification_channels WHERE enabled = 1 LIMIT 1',
  'sign-in': 'SELECT 1 FROM passkey UNION ALL SELECT 1 FROM twoFactor WHERE verified = 1 LIMIT 1',
  connection: 'SELECT 1 FROM integration_instances LIMIT 1',
  device: 'SELECT 1 FROM device_tokens LIMIT 1',
  agent: 'SELECT 1 FROM agent_identities WHERE revoked_at IS NULL LIMIT 1',
};

function parseStored(value: string | undefined): Stored {
  try {
    const raw = JSON.parse(value ?? '{}') as Partial<Stored>;
    return {
      dismissed: raw.dismissed === true,
      skipped: Array.isArray(raw.skipped)
        ? raw.skipped.filter((id): id is OnboardingStepId => SKIPPABLE_STEPS.includes(id))
        : [],
    };
  } catch {
    // A damaged value shows the checklist again rather than breaking the Home.
    return { dismissed: false, skipped: [] };
  }
}

/** The Getting started checklist, stored as one JSON value in `app_settings`. */
export function createOnboarding(sqlite: DatabaseSync) {
  function stored(): Stored {
    const row = sqlite.prepare('SELECT value FROM app_settings WHERE key=?').get(KEY) as
      | { value: string }
      | undefined;
    return parseStored(row?.value);
  }
  function get(): OnboardingState {
    const { dismissed, skipped } = stored();
    return {
      dismissed,
      steps: ONBOARDING_STEPS.map(({ id, level }) => ({
        id,
        level,
        done: sqlite.prepare(DONE[id]).get() !== undefined,
        skipped: skipped.includes(id),
      })),
    };
  }
  return {
    get,
    update(change: { dismissed?: boolean; skipped?: OnboardingStepId[] }): OnboardingState {
      const current = stored();
      const next: Stored = {
        dismissed: change.dismissed ?? current.dismissed,
        skipped: [...new Set(change.skipped ?? current.skipped)].filter((id) =>
          SKIPPABLE_STEPS.includes(id),
        ),
      };
      sqlite
        .prepare(
          'INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
        )
        .run(KEY, JSON.stringify(next));
      return get();
    },
  };
}

export type OnboardingStore = ReturnType<typeof createOnboarding>;
