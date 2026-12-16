import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createVault, hasSealedValues } from '../../../core/vault.js';
import { mailbox } from '@homora/contracts';
import { createSmtpSettings } from './smtp-settings.js';
import { createNotificationChannels } from '../channels/notification-channels.js';

it('keeps the password sealed, preserves it on blank edit and explicitly clears authentication', () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-smtp-'));
  const path = join(dir, 'db.sqlite');
  const db = createDatabase(path);
  try {
    const sqlite = getSqliteHandle(db.db);
    const settings = createSmtpSettings(sqlite, createVault(path));
    const initial = {
      host: 'smtp.example.test',
      port: 587,
      tlsMode: 'starttls',
      allowPrivate: false,
      username: 'user',
      password: 'synthetic-test-value',
      fromAddress: 'homora@example.test',
    };
    expect(settings.save(initial)).toMatchObject({ hasPassword: true });
    expect(JSON.stringify(settings.get())).not.toContain(initial.password);
    expect(JSON.stringify(sqlite.prepare('SELECT * FROM smtp_settings').get())).not.toContain(
      initial.password,
    );
    expect(hasSealedValues(sqlite)).toBe(true);
    settings.save({ ...initial, password: '' });
    expect(settings.credentials().password).toBe(initial.password);
    expect(() => settings.save({ ...initial, username: 'other', password: '' })).toThrowError(
      'Password required',
    );
    settings.save({ ...initial, username: '', password: '' });
    expect(settings.get()).toMatchObject({ hasPassword: false });
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('accepts bounded single addresses and seals a small distinct recipient list', () => {
  for (const input of [
    'x@example.test\r\nBcc:evil@example.test',
    'a@example.test, b@example.test',
    'A <a@example.test>',
    'a..b@example.test',
  ])
    expect(mailbox.safeParse(input).success).toBe(false);
  const dir = mkdtempSync(join(tmpdir(), 'homora-email-'));
  const path = join(dir, 'db.sqlite');
  const db = createDatabase(path);
  try {
    const sqlite = getSqliteHandle(db.db);
    const channels = createNotificationChannels(sqlite, createVault(path));
    const input = { name: 'Email', type: 'email', enabled: true, recipients: ['one@example.test'] };
    const channel = channels.save(input);
    expect(channel).toMatchObject({ recipients: input.recipients });
    expect(
      JSON.stringify(sqlite.prepare('SELECT * FROM notification_channels').all()),
    ).not.toContain(input.recipients[0]);
    expect(() =>
      channels.save({ ...input, recipients: ['one@example.test', 'ONE@example.test'] }),
    ).toThrowError('Invalid recipients');
    expect(() =>
      channels.save({
        ...input,
        recipients: Array.from({ length: 6 }, (_, i) => `a${i}@example.test`),
      }),
    ).toThrowError('Too big');
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
