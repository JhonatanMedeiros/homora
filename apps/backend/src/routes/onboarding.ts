import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { SKIPPABLE_STEPS, type OnboardingStepId } from '@homora/shared';
import type { OnboardingStore } from '../onboarding/onboarding.js';
import { errorBody } from '../api-error.js';

const bodySchema = z
  .object({
    dismissed: z.boolean().optional(),
    skipped: z
      .array(z.string().refine((id) => SKIPPABLE_STEPS.includes(id as OnboardingStepId)))
      .max(SKIPPABLE_STEPS.length)
      .optional(),
  })
  .strict();

export function registerOnboardingRoutes(app: FastifyInstance, onboarding: OnboardingStore) {
  app.get('/api/onboarding', () => onboarding.get());
  app.put('/api/onboarding', (request, reply) => {
    const body = bodySchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(errorBody('invalid-data'));
    return onboarding.update({
      dismissed: body.data.dismissed,
      skipped: body.data.skipped as OnboardingStepId[] | undefined,
    });
  });
}
