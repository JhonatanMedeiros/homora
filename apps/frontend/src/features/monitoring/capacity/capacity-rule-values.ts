import { capacityPolicySchema } from '@homora/contracts';
import type { Series } from './capacity-state';

export type RuleValues = {
  attention: string;
  critical: string;
  attentionRecovery: string;
  criticalRecovery: string;
  enter: string;
  recover: string;
};

const values = (...list: [number, number, number, number, number, number]): RuleValues => ({
  attention: String(list[0]),
  critical: String(list[1]),
  attentionRecovery: String(list[2]),
  criticalRecovery: String(list[3]),
  enter: String(list[4]),
  recover: String(list[5]),
});

export const presets = [
  { label: 'capacitySettings.presetDefault', values: values(80, 90, 75, 85, 10, 10) },
  { label: 'capacitySettings.presetRelaxed', values: values(85, 95, 80, 90, 30, 30) },
  { label: 'capacitySettings.presetEarly', values: values(70, 85, 65, 80, 5, 15) },
] as const;

export function valuesOf(item: Series): RuleValues {
  const policy = item.policy;
  if (!policy) return presets[0].values;
  return values(
    policy.attention,
    policy.critical,
    policy.attentionRecovery,
    policy.criticalRecovery,
    policy.enterMs / 60_000,
    policy.recoverMs / 60_000,
  );
}

export const policyOf = (rule: RuleValues, intervalMs: number) => ({
  attention: Number(rule.attention),
  critical: Number(rule.critical),
  attentionRecovery: Number(rule.attentionRecovery),
  criticalRecovery: Number(rule.criticalRecovery),
  enterMs: Number(rule.enter) * 60_000,
  recoverMs: Number(rule.recover) * 60_000,
  intervalMs,
});

const limitErrors = {
  critical: 'capacitySettings.criticalInvalid',
  attentionRecovery: 'capacitySettings.attentionRecoveryInvalid',
  criticalRecovery: 'capacitySettings.criticalRecoveryInvalid',
} as const;
export type LimitField = keyof typeof limitErrors;
const isLimitField = (field: unknown): field is LimitField =>
  typeof field === 'string' && field in limitErrors;

/** The message for each limit that breaks a relation of the contract. */
export function limitProblems(rule: RuleValues, intervalMs: number) {
  const checked = capacityPolicySchema.safeParse(policyOf(rule, intervalMs));
  const fields = (checked.error?.issues ?? [])
    .map((issue) => issue.path[0])
    .filter((field) => isLimitField(field));
  return Object.fromEntries(fields.map((field) => [field, limitErrors[field]])) as Partial<
    Record<LimitField, (typeof limitErrors)[LimitField]>
  >;
}
