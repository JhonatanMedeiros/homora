import { z } from 'zod';
import { clockTime } from '../profiles/index';

/**
 * When this browser changes what it presents. Times are the display's wall clock, so a new time
 * zone or a daylight saving change needs no conversion: a rule is in force while the clock says so.
 */
export const RULE_KINDS = ['profile', 'dim', 'quiet', 'rest'] as const;
export type RuleKind = (typeof RULE_KINDS)[number];
export const RULES_MAX = 30;
export const DIM_MIN = 0.1;
export const DIM_MAX = 0.5;

export const ruleSchema = z.object({
  id: z.string().min(1).max(64),
  kind: z.enum(RULE_KINDS),
  /** Days the span starts on; 0 is Sunday. */
  days: z.array(z.number().int().min(0).max(6)).max(7),
  from: clockTime,
  to: clockTime,
  /** For profile rules. */
  profileId: z.string().max(64).nullable().default(null),
  /** For dimming rules: how much darker, never past readable. */
  level: z.number().min(DIM_MIN).max(DIM_MAX).default(0.3),
});
export type TvRule = z.infer<typeof ruleSchema>;
export const scheduleSchema = z.array(ruleSchema).max(RULES_MAX);

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** Whether the rule covers a day and minute. A span that ends before it starts crosses midnight. */
function covers(rule: TvRule, day: number, minute: number): boolean {
  const from = minutesOf(rule.from);
  const to = minutesOf(rule.to);
  const starts = (which: number) => rule.days.includes(which);
  if (from === to) return starts(day);
  if (from < to) return starts(day) && minute >= from && minute < to;
  return (starts(day) && minute >= from) || (starts((day + 6) % 7) && minute < to);
}

export type InForce = Partial<Record<RuleKind, TvRule>>;

/** The rule of each kind in force at a moment; where two overlap, the first in the list. */
export function rulesAt(rules: TvRule[], at: number): InForce {
  const date = new Date(at);
  const day = date.getDay();
  const minute = date.getHours() * 60 + date.getMinutes();
  const found: InForce = {};
  for (const rule of rules)
    if (!found[rule.kind] && covers(rule, day, minute)) found[rule.kind] = rule;
  return found;
}

const signature = (inForce: InForce) => RULE_KINDS.map((kind) => inForce[kind]?.id ?? '').join('|');

export type Change = { at: number; inForce: InForce };

/** The next moment something starts or ends, within a week; null if nothing ever does. */
export function nextChange(rules: TvRule[], now: number): Change | null {
  if (rules.length === 0) return null;
  const current = signature(rulesAt(rules, now));
  const minute = 60_000;
  const start = Math.floor(now / minute) * minute;
  for (let step = 1; step <= 7 * 24 * 60; step++) {
    const at = start + step * minute;
    const inForce = rulesAt(rules, at);
    if (signature(inForce) !== current) return { at, inForce };
  }
  return null;
}

/** Rules that overlap an earlier one of the same kind, and so lose part of their time. */
export function conflicts(rules: TvRule[]): ReadonlySet<string> {
  const losing = new Set<string>();
  for (let day = 0; day < 7; day++)
    for (let minute = 0; minute < 24 * 60; minute++) {
      const taken = new Set<RuleKind>();
      for (const rule of rules) {
        if (!covers(rule, day, minute)) continue;
        if (taken.has(rule.kind)) losing.add(rule.id);
        taken.add(rule.kind);
      }
    }
  return losing;
}
