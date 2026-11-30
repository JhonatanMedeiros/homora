import { readText, writeText } from './files';
import { parsePreferences, type Preferences } from './preference-values';

const FILE = 'preferences.json';

export const loadPreferences = () => parsePreferences(readText(FILE));

/** Changes some choices and keeps the others. */
export const savePreferences = (changes: Partial<Preferences>) =>
  writeText(FILE, JSON.stringify({ ...loadPreferences(), ...changes }));
