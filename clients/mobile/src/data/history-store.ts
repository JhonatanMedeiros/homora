import type { DeviceIncidents, DeviceServiceDetail, DeviceStatus } from '@homora/device-contract';
import { emptyHistory, parseHistory, serializeHistory, type History } from './history.ts';

/** Where the history lives. Given from outside, so that it is tested without a device. */
export type HistoryFile = {
  read: () => string | null;
  write: (text: string) => void;
  remove: () => void;
  /** False once the person turned offline storage off. */
  enabled: () => boolean;
  now: () => number;
};

/** Nothing here may fail a sync or a screen. */
function attempt(step: () => void) {
  try {
    step();
  } catch (error) {
    console.warn('Could not store the offline history', error);
  }
}

export function createHistoryStore({ read, write, remove, enabled, now }: HistoryFile) {
  function clear() {
    try {
      remove();
    } catch (error) {
      console.warn('Could not remove the offline history', error);
      // What cannot be removed is emptied; what cannot be emptied stays filed under its pairing.
      attempt(() => write(''));
    }
  }

  function persist(history: History) {
    const text = serializeHistory(history);
    if (text === null) clear();
    else attempt(() => write(text));
  }

  /** Reading also erases what expired. */
  function load(pairing: string): History {
    if (!enabled()) return emptyHistory(pairing);
    const text = read();
    const history = parseHistory(text, pairing, now());
    // A file of another pairing is left to whoever switches: this reader may be a late one.
    const theirs = text?.includes(`"pairing":${JSON.stringify(pairing)}`);
    if (theirs && serializeHistory(history) !== text) persist(history);
    return history;
  }

  function change(pairing: string, edit: (history: History) => History) {
    if (enabled()) attempt(() => persist(edit(load(pairing))));
  }

  const saved = <T>(value: T) => ({ at: now(), value });

  return {
    load,
    clear,
    /** At startup and on a switch: only the pairing in use may have history. */
    keepOnly(pairing: string | null) {
      attempt(() => {
        const text = read();
        if (text === null) return;
        if (!pairing || !enabled() || !text.includes(`"pairing":${JSON.stringify(pairing)}`)) clear();
        else load(pairing);
      });
    },
    saveStatus: (pairing: string, status: DeviceStatus) =>
      change(pairing, (history) => ({ ...history, status: saved(status) })),
    saveIncidents: (pairing: string, incidents: DeviceIncidents) =>
      change(pairing, (history) => ({ ...history, incidents: saved(incidents) })),
    /** A null detail forgets that one: the server no longer has it. */
    saveDetail: (pairing: string, key: string, detail: DeviceServiceDetail | null) =>
      change(pairing, (history) => {
        const { [key]: _previous, ...others } = history.details;
        return { ...history, details: detail ? { ...others, [key]: saved(detail) } : others };
      }),
  };
}
