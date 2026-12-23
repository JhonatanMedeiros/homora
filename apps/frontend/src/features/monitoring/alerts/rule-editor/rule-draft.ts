import { alertRoutingInputSchema, type AlertRoutingRule } from '@homora/contracts';
import { dates } from '@/i18n/index';

type Step = NonNullable<AlertRoutingRule['followUps']>[number];
type Window = NonNullable<AlertRoutingRule['schedule']>['windows'][number];
export type DraftWindow = { key: number; day: number; start: string; end: string };
export type DraftStep = {
  key: number;
  kind: Step['kind'];
  delay: string;
  channels: number[];
  repeats: string;
  interval: string;
  keepInterval: boolean;
};

let draftKey = 0;
export const nextDraftKey = () => ++draftKey;
export type RuleDraft = {
  priority: string;
  enabled: boolean;
  selector: AlertRoutingRule['selector'];
  action: 'deliver' | 'discard';
  channels: number[];
  grouping: 'off' | 'monitor' | 'group';
  groupingSeconds: string;
  scheduleEnabled: boolean;
  timeZone: string;
  windows: DraftWindow[];
  steps: DraftStep[];
};

const minuteText = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
export function minuteValue(value: string, end: boolean) {
  const match = /^(\d{2}):(\d{2})$/u.exec(value);
  if (!match) return NaN;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return minute < 60 && (hour < 24 || (end && hour === 24 && minute === 0))
    ? hour * 60 + minute
    : NaN;
}
const numeric = (value: string) => (value.trim() === '' ? NaN : Number(value));
function scaled(value: string, unit: number) {
  const raw = numeric(value) * unit;
  const rounded = Math.round(raw);
  return Number.isFinite(raw) && Math.abs(raw - rounded) < 0.000001 ? rounded : NaN;
}

export function draftRule(rule: AlertRoutingRule | null, nextPriority: number): RuleDraft {
  return {
    priority: String(rule?.priority ?? nextPriority),
    enabled: rule?.enabled ?? true,
    selector: rule?.selector ?? {},
    action: rule?.action.kind ?? 'deliver',
    channels: rule?.action.kind === 'deliver' ? rule.action.channelIds : [],
    grouping: rule?.grouping?.by ?? 'off',
    groupingSeconds: String((rule?.grouping?.windowMs ?? 60_000) / 1000),
    scheduleEnabled: !!rule?.schedule,
    timeZone: rule?.schedule?.timeZone ?? dates().zone(),
    windows: rule?.schedule?.windows.map((window) => ({
      key: nextDraftKey(),
      day: window.day,
      start: minuteText(window.startMinute),
      end: minuteText(window.endMinute),
    })) ?? [{ key: nextDraftKey(), day: 1, start: '09:00', end: '17:00' }],
    steps:
      rule?.followUps?.map((step) => ({
        key: nextDraftKey(),
        kind: step.kind,
        delay: String(step.delayMs / 60_000),
        channels: step.channelIds,
        repeats: String(step.repeats),
        interval: String((step.repeatEveryMs ?? 60_000) / 60_000),
        keepInterval: step.repeatEveryMs !== undefined,
      })) ?? [],
  };
}

export function parseRuleDraft(draft: RuleDraft) {
  const windows: Window[] = draft.windows.map((window) => ({
    day: window.day,
    startMinute: minuteValue(window.start, false),
    endMinute: minuteValue(window.end, true),
  }));
  const steps = draft.steps.map((step) => ({
    kind: step.kind,
    delayMs: scaled(step.delay, 60_000),
    channelIds: step.channels,
    repeats: numeric(step.repeats),
    ...(numeric(step.repeats) > 0 || step.keepInterval
      ? { repeatEveryMs: scaled(step.interval, 60_000) }
      : {}),
  }));
  return alertRoutingInputSchema.safeParse({
    priority: numeric(draft.priority),
    enabled: draft.enabled,
    selector: draft.selector,
    action:
      draft.action === 'discard'
        ? { kind: 'discard' }
        : { kind: 'deliver', channelIds: draft.channels },
    ...(draft.grouping === 'off'
      ? {}
      : { grouping: { by: draft.grouping, windowMs: scaled(draft.groupingSeconds, 1000) } }),
    ...(draft.scheduleEnabled ? { schedule: { timeZone: draft.timeZone.trim(), windows } } : {}),
    ...(steps.length > 0 ? { followUps: steps } : {}),
  });
}
