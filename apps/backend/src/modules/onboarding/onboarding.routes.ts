import type { FastifyInstance } from 'fastify';
import { onboarding as routes } from '@homora/contracts';
import { SKIPPABLE_STEPS, type OnboardingStepId } from '@homora/shared';
import { registerRoute } from '../../core/http/index.js';
import type { OnboardingStore } from './onboarding.js';

const isSkippable = (id: string): id is OnboardingStepId =>
  (SKIPPABLE_STEPS as readonly string[]).includes(id);

export function registerOnboardingRoutes(app: FastifyInstance, onboarding: OnboardingStore) {
  registerRoute(app, routes.read, () => onboarding.get());
  registerRoute(app, routes.save, ({ body }) =>
    onboarding.update({ dismissed: body.dismissed, skipped: body.skipped?.filter(isSkippable) }),
  );
}
