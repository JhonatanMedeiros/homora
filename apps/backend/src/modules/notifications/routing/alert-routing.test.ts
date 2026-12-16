import { expect, it } from 'vitest';
import { alertRoutingRuleSchema } from '@homora/contracts';
import { routeAlert, type AlertRoutingEvent } from './alert-routing.js';

const event: AlertRoutingEvent = {
  monitorId: 12,
  groupId: 3,
  eventType: 'down',
  severity: 'critical',
};

it('uses the first enabled matching rule across all selectors', () => {
  expect(
    routeAlert(
      event,
      [
        { id: 1, priority: 1, enabled: false, selector: {}, action: { kind: 'discard' } },
        {
          id: 2,
          priority: 5,
          enabled: true,
          selector: {
            monitorIds: [11, 12],
            groupIds: [3],
            eventTypes: ['down'],
            severities: ['critical'],
          },
          action: { kind: 'deliver', channelIds: [2, 3, 2] },
        },
        { id: 3, priority: 8, enabled: true, selector: {}, action: { kind: 'discard' } },
      ],
      [1, 2],
    ),
  ).toEqual({ ruleId: 2, channelIds: [2], discarded: false });
});

it('broadcasts when no rule matches, including for an event without a monitor', () => {
  expect(
    routeAlert(
      { ...event, monitorId: null, groupId: null },
      [
        {
          id: 1,
          priority: 0,
          enabled: true,
          selector: { monitorIds: [12] },
          action: { kind: 'discard' },
        },
      ],
      [4, 5],
    ),
  ).toEqual({ ruleId: null, channelIds: [4, 5], discarded: false });
});

it('requires a matching rule before routing new measurement events', () => {
  const measurement = { ...event, monitorId: null, groupId: null, eventType: 'measurement-down' };
  expect(routeAlert(measurement, [], [4])).toEqual({
    ruleId: null,
    channelIds: [],
    discarded: false,
  });
  expect(
    routeAlert(
      measurement,
      [
        {
          id: 1,
          priority: 0,
          enabled: true,
          selector: { eventTypes: ['measurement-down'] },
          action: { kind: 'deliver', channelIds: [4] },
        },
      ],
      [4],
    ),
  ).toEqual({ ruleId: 1, channelIds: [4], discarded: false });
});

it('requires an explicit discard rather than a delivery with no channels', () => {
  expect(
    alertRoutingRuleSchema.safeParse({
      id: 1,
      priority: 0,
      enabled: true,
      selector: {},
      action: { kind: 'deliver', channelIds: [] },
    }).success,
  ).toBe(false);
  expect(
    routeAlert(
      event,
      [{ id: 1, priority: 0, enabled: true, selector: {}, action: { kind: 'discard' } }],
      [4],
    ),
  ).toEqual({ ruleId: 1, channelIds: [], discarded: true });
});
