import type { MessageKey } from '@/i18n';

/** Subpages of Settings. Each one is a route of its own so it can be linked and reached from the palette. */
export const settingsSections: {
  id: 'visual' | 'pages' | 'alerts' | 'public' | 'tv' | 'devices' | 'privacy' | 'backup';
  title: MessageKey;
  description: MessageKey;
}[] = [
  {
    id: 'visual',
    title: 'settings.section.visual',
    description: 'settings.section.visualHint',
  },
  {
    id: 'pages',
    title: 'settings.section.pages',
    description: 'settings.section.pagesHint',
  },
  {
    id: 'alerts',
    title: 'settings.section.alerts',
    description: 'settings.section.alertsHint',
  },
  {
    id: 'devices',
    title: 'settings.section.devices',
    description: 'settings.section.devicesHint',
  },
  {
    id: 'public',
    title: 'settings.section.public',
    description: 'settings.section.publicHint',
  },
  {
    id: 'tv',
    title: 'settings.section.tv',
    description: 'settings.section.tvHint',
  },
  {
    id: 'privacy',
    title: 'settings.section.privacy',
    description: 'settings.section.privacyHint',
  },
  {
    id: 'backup',
    title: 'settings.section.backup',
    description: 'settings.section.backupHint',
  },
];

export type SettingsSection = (typeof settingsSections)[number]['id'];

/** The installation list, in the order a phone reads it. Wide screens keep this list beside the page. */
export const settingsGroups: {
  label: MessageKey;
  sections: SettingsSection[];
}[] = [
  { label: 'settings.group.house', sections: ['visual', 'pages'] },
  { label: 'settings.group.alerts', sections: ['alerts'] },
  { label: 'settings.group.access', sections: ['public', 'tv', 'devices'] },
  { label: 'settings.group.data', sections: ['privacy', 'backup'] },
];

export const isSettingsSection = (value: string | undefined): value is SettingsSection =>
  settingsSections.some((section) => section.id === value);

export const settingsPath = (section?: SettingsSection) =>
  section ? `/manage/settings/${section}` : '/manage/settings';

/** Subpages of the profile. Browser preferences live here; the installation does not. */
export const accountSections: {
  id: 'protection' | 'access' | 'see';
  title: MessageKey;
  description: MessageKey;
  group: 'account' | 'browser';
}[] = [
  {
    id: 'protection',
    title: 'account.section.protection',
    description: 'account.section.protectionHint',
    group: 'account',
  },
  {
    id: 'access',
    title: 'account.section.access',
    description: 'account.section.accessHint',
    group: 'account',
  },
  {
    id: 'see',
    title: 'account.section.see',
    description: 'account.section.seeHint',
    group: 'browser',
  },
];

export type AccountSection = (typeof accountSections)[number]['id'];

export const isAccountSection = (value: string | undefined): value is AccountSection =>
  accountSections.some((section) => section.id === value);

export const accountPath = (section?: AccountSection) =>
  section ? `/account/${section}` : '/account';
