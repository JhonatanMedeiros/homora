import { expect, it } from 'vitest';
import { draftRule, parseRuleDraft } from './rule-draft';
import type { AlertRoutingRule } from '@homora/contracts';

it('preserves an existing policy including overnight windows and precise deadlines', () => {
  const original: AlertRoutingRule = {
    id: 9,
    priority: 4,
    enabled: true,
    selector: { monitorIds: [2], eventTypes: ['down'], severities: ['critical'] },
    action: { kind: 'deliver', channelIds: [3, 4] },
    grouping: { by: 'group', windowMs: 1001 },
    schedule: {
      timeZone: 'America/Sao_Paulo',
      windows: [
        { day: 1, startMinute: 1380, endMinute: 1440 },
        { day: 2, startMinute: 30, endMinute: 300 },
      ],
    },
    followUps: [
      { kind: 'reminder', delayMs: 60_001, channelIds: [4], repeats: 2, repeatEveryMs: 60_003 },
    ],
  };
  const result = parseRuleDraft(draftRule(original, 10));
  const { id: _id, ...input } = original;
  expect(result).toMatchObject({ success: true, data: input });
});

it('rejects missing channels, invalid time windows and imprecise durations', () => {
  const draft = draftRule(null, 10);
  expect(parseRuleDraft(draft).success).toBe(false);
  draft.channels = [1];
  draft.scheduleEnabled = true;
  draft.windows[0] = { ...draft.windows[0], day: 1, start: '24:00', end: '01:00' };
  expect(parseRuleDraft(draft).success).toBe(false);
  draft.windows[0] = { ...draft.windows[0], day: 1, start: '23:00', end: '01:00' };
  draft.grouping = 'monitor';
  draft.groupingSeconds = '1.0005';
  expect(parseRuleDraft(draft).success).toBe(false);
  draft.groupingSeconds = '1.001';
  expect(parseRuleDraft(draft).success).toBe(true);
});

it('preserves a configured repeat interval even when repetitions are currently zero', () => {
  const rule: AlertRoutingRule = {
    id: 4,
    priority: 1,
    enabled: true,
    selector: {},
    action: { kind: 'deliver', channelIds: [1] },
    followUps: [
      { kind: 'reminder', delayMs: 60_000, channelIds: [1], repeats: 0, repeatEveryMs: 120_000 },
    ],
  };
  const { id: _id, ...input } = rule;
  expect(parseRuleDraft(draftRule(rule, 10))).toMatchObject({ success: true, data: input });
});
