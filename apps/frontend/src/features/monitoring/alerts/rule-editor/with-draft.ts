import type { AlertRoutingRule } from '@homora/contracts';

/** The saved rules with this draft in place of the rule being edited, or added when it is new. */
export function withDraft(
  rules: readonly AlertRoutingRule[],
  rule: AlertRoutingRule | null,
  draft: Omit<AlertRoutingRule, 'id'>,
): AlertRoutingRule[] {
  if (rule) return rules.map((item) => (item.id === rule.id ? { ...draft, id: rule.id } : item));
  const next = rules.reduce((highest, item) => Math.max(highest, item.id), 0) + 1;
  return [...rules, { ...draft, id: next }];
}
