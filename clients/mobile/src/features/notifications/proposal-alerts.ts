import * as Notifications from 'expo-notifications';
import type { PendingReview } from '@homora/device-contract';
import { getReviewState, listReviews, reviewCapability } from '../../data/review-api';
import { loadReviewCredential } from '../../data/review-credential';
import { readText, removeFile, writeText } from '../../data/files';
import { loadPreferences, savePreferences } from '../../data/preferences';
import { loadConnection } from '../../data/storage';
import { t } from '../../i18n/i18n';
import { createProposalPoll, proposalNotice } from './proposal-poll';

const CHANNEL = 'proposals';
const FILE = 'proposal-seen.json';
const versions = new Map<string, number>();
const seenByPairing = (): Record<string, string> => {
  try {
    const value: unknown = JSON.parse(readText(FILE) ?? '{}');
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value)
            .filter(
              ([key, text]) => /^[A-Za-z0-9._-]{1,100}$/.test(key) && typeof text === 'string',
            )
            .slice(0, 5),
        )
      : {};
  } catch {
    return {};
  }
};

async function current(pairing: string) {
  const preferences = loadPreferences();
  return (
    preferences.proposalNotifications &&
    versions.get(pairing) === preferences.proposalNotificationsVersion &&
    (await loadConnection())?.id === pairing
  );
}
const poll = createProposalPoll({
  read: (pairing) => seenByPairing()[pairing] ?? null,
  write: (pairing, text) => {
    const entries = { ...seenByPairing() };
    delete entries[pairing];
    writeText(
      FILE,
      JSON.stringify(Object.fromEntries([...Object.entries(entries), [pairing, text]].slice(-5))),
    );
  },
  current,
  now: Date.now,
  async load(pairing) {
    versions.set(pairing, loadPreferences().proposalNotificationsVersion);
    const connection = await loadConnection();
    if (!connection || connection.id !== pairing) return null;
    const token = await loadReviewCredential(pairing, connection.url);
    if (!token || !(await reviewCapability(connection)).ok) return null;
    const items: PendingReview[] = [];
    const cursors = new Set<string>();
    let after: string | undefined;
    do {
      // oxlint-disable-next-line eslint/no-await-in-loop -- each cursor comes from the previous page
      const page = await listReviews(connection, token, after);
      // oxlint-disable-next-line eslint/no-await-in-loop -- stop before using a page from a server the person left
      if (!page.ok || !(await current(pairing))) return null;
      items.push(...page.value.items);
      if (items.length > 2000) return null;
      after = page.value.next ?? undefined;
      if (after && cursors.has(after)) return null;
      if (after) cursors.add(after);
    } while (after);
    return items;
  },
  async schedule(pairing, id) {
    const connection = await loadConnection();
    if (!connection || connection.id !== pairing) return false;
    const token = await loadReviewCredential(pairing, connection.url);
    if (!token) return false;
    const state = await getReviewState(connection, token, id);
    if (!state.ok || state.value !== 'pending' || !(await current(pairing))) return false;
    await Notifications.scheduleNotificationAsync({
      ...proposalNotice(pairing, id, t('reviewNoticeTitle'), t('reviewNoticeBody')),
      trigger: { channelId: CHANNEL },
    });
    return true;
  },
});

/** The background task can fail here without stopping the existing service alerts. */
export async function notifyProposals(pairing: string) {
  if (!loadPreferences().proposalNotifications || (await loadConnection())?.id !== pairing) return;
  await poll(pairing);
}

export async function chooseProposalNotifications(enabled: boolean) {
  if (enabled) {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: t('reviewNotify'),
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    if (!(await Notifications.requestPermissionsAsync()).granted) return false;
    removeFile(FILE);
  }
  savePreferences({
    proposalNotifications: enabled,
    proposalNotificationsVersion: loadPreferences().proposalNotificationsVersion + 1,
  });
  return true;
}
