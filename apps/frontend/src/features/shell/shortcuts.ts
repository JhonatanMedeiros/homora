import type { MessageKey } from '@/i18n';
import type { Tab } from './app-nav';

/** How long the second key of a `g` chord may take. */
export const CHORD_TIMEOUT_MS = 1000;

export type ShortcutGroup = 'global' | 'navigation' | 'services' | 'reviews';

export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
  'global',
  'navigation',
  'services',
  'reviews',
];

export type ShortcutAction =
  | { type: 'palette' }
  | { type: 'help' }
  | { type: 'go'; tab: Exclude<Tab, 'account'> }
  | { type: 'problems' }
  | { type: 'newService' }
  | { type: 'page'; index: number };

export type Shortcut = {
  /** Keys as shown to the person, in order. */
  keys: string[];
  label: MessageKey;
  group: ShortcutGroup;
  /** True for the shortcuts that use Ctrl/Cmd and so stay on when single keys are off. */
  modifier?: boolean;
  /** Screen-local shortcuts stay active inside their screen even when global single-keys are off. */
  contextual?: boolean;
  action?: ShortcutAction;
};

/** The single source for the shortcut list, the help dialog and the key handler. */
export const SHORTCUTS: Shortcut[] = [
  { keys: ['Ctrl/⌘', 'K'], label: 'shortcuts.paletteToggle', group: 'global', modifier: true },
  { keys: ['/'], label: 'shortcuts.palette', group: 'global', action: { type: 'palette' } },
  { keys: ['?'], label: 'shortcuts.help', group: 'global', action: { type: 'help' } },
  {
    keys: ['g', 'h'],
    label: 'shortcuts.goHome',
    group: 'navigation',
    action: { type: 'go', tab: 'home' },
  },
  {
    keys: ['g', 'i'],
    label: 'shortcuts.goIntegrations',
    group: 'navigation',
    action: { type: 'go', tab: 'integrations' },
  },
  {
    keys: ['g', 'p'],
    label: 'shortcuts.goProblems',
    group: 'navigation',
    action: { type: 'problems' },
  },
  {
    keys: ['g', 'a'],
    label: 'shortcuts.goAgents',
    group: 'navigation',
    action: { type: 'go', tab: 'agents' },
  },
  {
    keys: ['g', 't'],
    label: 'shortcuts.goActivity',
    group: 'navigation',
    action: { type: 'go', tab: 'activity' },
  },
  {
    keys: ['g', 's'],
    label: 'shortcuts.goSettings',
    group: 'navigation',
    action: { type: 'go', tab: 'settings' },
  },
  { keys: ['1–9'], label: 'shortcuts.pages', group: 'navigation' },
  { keys: ['n'], label: 'shortcuts.newService', group: 'services', action: { type: 'newService' } },
  { keys: ['Space'], label: 'shortcuts.quickPeek', group: 'services', contextual: true },
  { keys: ['J', 'K'], label: 'shortcuts.reviewNav', group: 'reviews', contextual: true },
  { keys: ['A'], label: 'shortcuts.reviewApprove', group: 'reviews', contextual: true },
  { keys: ['R'], label: 'shortcuts.reviewReject', group: 'reviews', contextual: true },
];

/** Chord shortcuts by their second key (all of them start with `g`). */
export const CHORDS = new Map(
  SHORTCUTS.filter((item) => item.action && item.keys.length === 2 && item.keys[0] === 'g').map(
    (item) => [item.keys[1], item.action],
  ),
);
export const SINGLE_KEYS = new Map(
  SHORTCUTS.filter((item) => item.action && item.keys.length === 1).map((item) => [
    item.keys[0],
    item.action,
  ]),
);

/** The keys of the `g` shortcut that goes to a section, for hints (for example `g i`). */
export const chordFor = (tab: Tab) =>
  SHORTCUTS.find((item) => item.action?.type === 'go' && item.action.tab === tab)?.keys;

const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock']);
export const isModifierKey = (key: string) => MODIFIER_KEYS.has(key);
