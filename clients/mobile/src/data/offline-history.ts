import { createHistoryStore } from './history-store';
import { readText, removeFile, writeText } from './files';
import { parseAnswer } from './last-answer';
import { loadPreferences } from './preferences';

const FILE = 'history.json';
/** Where earlier versions kept the last status, filed under the address. */
const LAST_ANSWER = 'last-answer.json';

export const history = createHistoryStore({
  read: () => readText(FILE),
  write: (text) => writeText(FILE, text),
  remove: () => removeFile(FILE),
  enabled: () => loadPreferences().offlineHistory,
  now: () => Date.now(),
});

/** Moves the answer of an earlier version over, once, keeping the age it had. */
export function adoptLastAnswer(url: string, pairing: string) {
  const status = parseAnswer(readText(LAST_ANSWER), url);
  if (!status) return;
  const at = Math.min(Date.parse(status.generatedAt), Date.now());
  if (loadPreferences().offlineHistory && Number.isFinite(at))
    writeText(FILE, JSON.stringify({ pairing, status: { at, value: status }, details: {} }));
  dropLastAnswer();
}

function dropLastAnswer() {
  try {
    removeFile(LAST_ANSWER);
  } catch (error) {
    console.warn(error);
  }
}

/** Erases the history, and whatever an earlier version left. */
export function purgeHistory() {
  history.clear();
  dropLastAnswer();
}
