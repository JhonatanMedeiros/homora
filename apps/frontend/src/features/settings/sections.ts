import {
  Bell,
  Download,
  Globe,
  Home,
  Palette,
  ShieldCheck,
  Tv,
  Watch,
  type LucideIcon,
} from 'lucide-react';
import type { MessageKey } from '@/i18n';

/** Subpages of Settings. Each one is a route of its own so it can be linked and reached from the palette. */
export const settingsSections: {
  id: 'visual' | 'pages' | 'alerts' | 'public' | 'tv' | 'devices' | 'privacy' | 'backup';
  icon: LucideIcon;
  title: MessageKey;
  description: MessageKey;
}[] = [
  {
    id: 'visual',
    icon: Palette,
    title: 'settings.section.visual',
    description: 'settings.section.visualHint',
  },
  {
    id: 'pages',
    icon: Home,
    title: 'settings.section.pages',
    description: 'settings.section.pagesHint',
  },
  {
    id: 'alerts',
    icon: Bell,
    title: 'settings.section.alerts',
    description: 'settings.section.alertsHint',
  },
  {
    id: 'devices',
    icon: Watch,
    title: 'settings.section.devices',
    description: 'settings.section.devicesHint',
  },
  {
    id: 'public',
    icon: Globe,
    title: 'settings.section.public',
    description: 'settings.section.publicHint',
  },
  {
    id: 'tv',
    icon: Tv,
    title: 'settings.section.tv',
    description: 'settings.section.tvHint',
  },
  {
    id: 'privacy',
    icon: ShieldCheck,
    title: 'settings.section.privacy',
    description: 'settings.section.privacyHint',
  },
  {
    id: 'backup',
    icon: Download,
    title: 'settings.section.backup',
    description: 'settings.section.backupHint',
  },
];

export type SettingsSection = (typeof settingsSections)[number]['id'];

/** Installation sections in navigation order. */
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
}[] = [
  {
    id: 'protection',
    title: 'account.section.protection',
  },
  {
    id: 'access',
    title: 'account.section.access',
  },
  {
    id: 'see',
    title: 'account.section.see',
  },
];

export type AccountSection = (typeof accountSections)[number]['id'];

export const isAccountSection = (value: string | undefined): value is AccountSection =>
  accountSections.some((section) => section.id === value);

export const accountPath = (section?: AccountSection) =>
  section ? `/account/${section}` : '/account';
