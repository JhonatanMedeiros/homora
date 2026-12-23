import type { PendingReview } from '@homora/device-contract';

const MAX_IDS = 2000;
const ID = /^[a-f0-9]{32}$/;
type Store = { pairing: string; ids: string[] };

/** Only opaque routing identifiers may leave the app in a notification. */
export function proposalNotice(pairing: string, id: string, title: string, body: string) {
  return {
    identifier: `proposal-${pairing}-${id}`,
    content: { title, body, data: { route: 'proposal', pairing, proposalId: id } },
  };
}

export function parseProposalSeen(text: string | null, pairing: string): Store | null {
  try {
    const value: unknown = JSON.parse(text ?? 'null');
    if (
      typeof value !== 'object' ||
      value === null ||
      !('pairing' in value) ||
      !('ids' in value) ||
      value.pairing !== pairing ||
      !Array.isArray(value.ids) ||
      value.ids.length > MAX_IDS ||
      !value.ids.every((id: unknown) => typeof id === 'string' && ID.test(id))
    )
      return null;
    return { pairing, ids: [...new Set(value.ids)] };
  } catch {
    return null;
  }
}

/** Serializes overlapping checks and only remembers an alert after scheduling succeeds. */
export function createProposalPoll(deps: {
  read(pairing: string): string | null;
  write(pairing: string, text: string): void;
  current(pairing: string): Promise<boolean>;
  load(pairing: string): Promise<PendingReview[] | null>;
  schedule(pairing: string, id: string): Promise<boolean>;
  now(): number;
}) {
  const running = new Map<string, Promise<void>>();
  async function run(pairing: string) {
    const pending = await deps.load(pairing);
    if (!pending || pending.length > MAX_IDS || !(await deps.current(pairing))) return;
    const valid = pending.filter((item) => item.state === 'pending' && item.expiresAt > deps.now());
    const saved = parseProposalSeen(deps.read(pairing), pairing);
    if (!saved) {
      deps.write(pairing, JSON.stringify({ pairing, ids: valid.map((item) => item.id) }));
      return;
    }
    const known = new Set(saved.ids);
    for (const item of valid) {
      if (known.has(item.id)) continue;
      // oxlint-disable-next-line eslint/no-await-in-loop -- check the active pairing before each notification
      if (!(await deps.current(pairing)) || item.expiresAt <= deps.now()) return;
      // oxlint-disable-next-line eslint/no-await-in-loop -- persist each successful notification before scheduling another
      if (!(await deps.schedule(pairing, item.id))) continue;
      known.add(item.id);
      deps.write(pairing, JSON.stringify({ pairing, ids: [...known].slice(-MAX_IDS) }));
    }
  }
  return (pairing: string) => {
    let work = running.get(pairing);
    if (!work) {
      work = run(pairing).finally(() => running.delete(pairing));
      running.set(pairing, work);
    }
    return work;
  };
}
