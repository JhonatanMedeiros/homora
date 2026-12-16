import { expect, it, vi, afterEach } from 'vitest';
import * as network from '../../../core/network/network-request.js';
import { createNotificationDelivery } from '../transport/notification-delivery.js';
import { createAlertRoutingStore } from '../routing/alert-routing-store.js';
import { createAlertGroupReader } from './alert-group-reader.js';
import { service, downEvent, setup } from '../transport/notification-delivery-fixtures.js';

afterEach(() => vi.restoreAllMocks());

function configureGroup(
  db: ReturnType<typeof setup>['db'],
  saveWebhook: ReturnType<typeof setup>['saveWebhook'],
) {
  db.exec(`INSERT INTO service_groups(id,name,position) VALUES(3,'Home',0);
    INSERT INTO monitors(id,name) VALUES(1,'Example'),(2,'Other');
    INSERT INTO services(id,url,category,description) VALUES(1,'https://one.example','Home',''),(2,'https://two.example','Home','')`);
  const channel = saveWebhook('Hook', 'https://hooks.example/group');
  createAlertRoutingStore(db).save({
    priority: 1,
    enabled: true,
    selector: {},
    grouping: { by: 'group', windowMs: 60_000 },
    action: { kind: 'deliver', channelIds: [channel.id] },
  });
}

function checkGroupPages(db: ReturnType<typeof setup>['db']) {
  const reader = createAlertGroupReader(db);
  expect(reader.list(10).items).toMatchObject([{ id: 1, count: 3, state: 'open' }]);
  const page = reader.members(1, 2)!;
  expect(page.items.map(({ eventType }) => eventType)).toEqual(['up', 'down']);
  expect(reader.members(1, 2, page.nextBefore!)!.items.map(({ eventType }) => eventType)).toEqual([
    'down',
  ]);
}

it('groups related outages by configured group and includes a recovery before the summary', async () => {
  const { db, channels, saveWebhook, cleanup } = setup();

  let now = Date.parse('2026-12-07T12:00:00Z');
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 200, body: '' });
  configureGroup(db, saveWebhook);
  const delivery = createNotificationDelivery(db, channels);
  try {
    const first = downEvent();
    const second = { ...downEvent(), service: { id: 2, name: 'Other' } };
    delivery.publish([first, second], [service]);
    delivery.publish(
      [{ ...first, event: 'up', status: 'available', reason: 'responding' }],
      [service],
    );
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_delivery_jobs').get()).toEqual({ n: 1 });
    expect(db.prepare('SELECT count FROM alert_groups').get()).toEqual({ count: 3 });
    checkGroupPages(db);
    expect(send).not.toHaveBeenCalled();
    now += 60_000;
    delivery.kick();
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    const payload = JSON.parse(send.mock.calls[0][2]!.jsonBody!);
    expect(payload.group).toMatchObject({
      count: 3,
      events: [
        { event: 'down', serviceName: 'Example' },
        { event: 'down', serviceName: 'Other' },
        { event: 'up', serviceName: 'Example' },
      ],
    });
    expect(JSON.stringify(payload.group)).not.toContain('cause');
    delivery.publish(
      [{ ...second, event: 'up', status: 'available', reason: 'responding' }],
      [service],
    );
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(JSON.parse(send.mock.calls[1][2]!.jsonBody!).event).toBe('up');
  } finally {
    await delivery.stop();
    cleanup();
  }
});

it('withholds a whole group when a silence matches any member', async () => {
  const { createAlertControlsStore } = await import('../controls/alert-controls-store.js');
  const { db, channels, saveWebhook, cleanup } = setup();

  let now = Date.parse('2026-12-07T12:00:00Z');
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 200, body: '' });
  configureGroup(db, saveWebhook);
  const delivery = createNotificationDelivery(db, channels);
  try {
    delivery.publish(
      [downEvent(), { ...downEvent(), service: { id: 2, name: 'Other' } }],
      [service],
    );
    createAlertControlsStore(db).createSilence(
      { selector: { monitorIds: [2] }, reason: 'Work', durationMs: 60_000 },
      { actor: 'user:synthetic', ipAddress: '127.0.0.1' },
      now,
    );
    now += 60_000;
    // Make the silence overlap the closing boundary without relying on a real clock.
    db.prepare('UPDATE alert_silences SET ends_at=?').run(now + 60_000);
    delivery.kick();
    await vi.waitFor(() =>
      expect(db.prepare('SELECT state,last_error FROM alert_delivery_jobs').get()).toEqual({
        state: 'cancelled',
        last_error: 'Silenced before delivery',
      }),
    );
    expect(send).not.toHaveBeenCalled();
  } finally {
    await delivery.stop();
    cleanup();
  }
});

it('after silence resumes only group members that remain open', async () => {
  const { createAlertControlsStore } = await import('../controls/alert-controls-store.js');
  const { db, channels, saveWebhook, cleanup } = setup();

  let now = Date.parse('2026-12-07T12:00:00Z');
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 200, body: '' });
  configureGroup(db, saveWebhook);
  db.exec(
    `INSERT INTO notification_states(service_id,state) VALUES(1,'{"status":"available","notifiedDown":false}'),(2,'{"status":"unavailable","notifiedDown":true}')`,
  );
  const controls = createAlertControlsStore(db);
  const writer = { actor: 'user:synthetic', ipAddress: '127.0.0.1' };
  const delivery = createNotificationDelivery(db, channels);
  try {
    delivery.publish(
      [downEvent(), { ...downEvent(), service: { id: 2, name: 'Other' } }],
      [service],
    );
    const silence = controls.createSilence(
      { selector: { monitorIds: [2] }, reason: 'Work', durationMs: 60_000 },
      writer,
      now,
    );
    now += 60_000;
    db.prepare('UPDATE alert_silences SET ends_at=?').run(now + 60_000);
    delivery.kick();
    await vi.waitFor(() =>
      expect(db.prepare('SELECT state FROM alert_delivery_jobs').get()).toEqual({
        state: 'cancelled',
      }),
    );
    controls.cancelSilence(silence.id, writer, now);
    delivery.kick();
    now += 60_000;
    delivery.kick();
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(JSON.parse(send.mock.calls[0][2]!.jsonBody!).group).toMatchObject({
      count: 1,
      events: [{ serviceName: 'Other' }],
    });
  } finally {
    await delivery.stop();
    cleanup();
  }
});
