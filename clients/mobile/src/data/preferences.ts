import { readText, writeText } from './files';
import { parsePreferences, type Preferences } from './theme-preference';

const FILE = 'preferences.json';

export const loadPreferences = () => parsePreferences(readText(FILE));

export const savePreferences = (preferences: Preferences) =>
  writeText(FILE, JSON.stringify(preferences));
