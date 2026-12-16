import { readText, removeFile, writeText } from './files';
import { parseShortcuts, serializeShortcuts, type ShortcutTarget } from './shortcut-choices';

const FILE = 'shortcuts.json';

export const loadShortcuts = (pairing: string) => parseShortcuts(readText(FILE), pairing);

export const saveShortcuts = (pairing: string, chosen: readonly ShortcutTarget[] | null) =>
  writeText(FILE, serializeShortcuts(readText(FILE), pairing, chosen));

export const clearShortcuts = () => removeFile(FILE);
