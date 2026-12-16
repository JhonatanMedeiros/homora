import { AUTO_APPROVAL_CATEGORIES, type AutoApprovalCategory } from '@homora/shared';

/**
 * The three stops of the dial: presets over the one policy the server has, a set of categories.
 * Nothing here can widen it; any other stored set reads as a custom choice.
 */
export const AUTONOMY_STOPS = [
  { id: 'ask', categories: [] },
  // Acknowledging stops alerts about an incident, so it is not part of the low-risk stop.
  { id: 'low', categories: ['organization', 'layout'] },
  { id: 'scoped', categories: AUTO_APPROVAL_CATEGORIES },
] as const satisfies readonly { id: string; categories: readonly AutoApprovalCategory[] }[];

export type AutonomyStop = (typeof AUTONOMY_STOPS)[number]['id'];

export function stopOf(categories: readonly AutoApprovalCategory[]): AutonomyStop | null {
  const match = AUTONOMY_STOPS.find(
    (stop) =>
      stop.categories.length === categories.length &&
      stop.categories.every((category) => categories.includes(category)),
  );
  return match?.id ?? null;
}

/** The scopes that let an agent propose something in each category. */
const CATEGORY_SCOPES: Record<AutoApprovalCategory, readonly string[]> = {
  organization: ['organization:propose', 'groups:propose', 'proposals:create'],
  acknowledgement: ['incidents:propose'],
  layout: ['layout:propose'],
};

export const canPropose = (category: AutoApprovalCategory, scopes: readonly string[]) =>
  CATEGORY_SCOPES[category].some((scope) => scopes.includes(scope));
