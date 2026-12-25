import {
  AlertTriangle,
  CalendarClock,
  FileDown,
  Grid3x3,
  Keyboard,
  Languages,
  LayoutGrid,
  LayoutList,
  LogOut,
  Moon,
  Palette,
  PanelsTopLeft,
  Plus,
  Rows3,
  Settings2,
  SunMoon,
  Table2,
  Tv,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { Page, Service } from '@homora/shared';
import { navItems, navPath, offered, type NavId } from '../app-nav';
import {
  accountPath,
  accountSections,
  settingsPath,
  settingsSections,
} from '@/features/settings/sections';
import { openThemeStudio } from '@/features/settings/studio/studio-store';
import { toolPath, toolbox } from '@/features/workspace/toolbox/registry';
import { VIEWS, type View } from '@/hooks/use-view-preferences';
import { THEME_MODES, type ThemeMode } from '@/lib/theme-mode';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { TV_PATH } from '@/lib/tv-route';
import { locales, setLocale, t, type Locale, type MessageKey } from '@/i18n/index';

export type OptionList = 'view' | 'theme' | 'page' | 'language';
export type CommandSection = 'navigate' | 'tools' | 'actions' | 'settings' | 'options';

export type PaletteCommand = {
  id: string;
  section: CommandSection;
  label: string;
  /** Other words people type for this command, in their language. */
  synonyms?: string;
  icon: LucideIcon;
  /** Shown before anything is typed; the rest only answers a search. */
  listed: boolean;
  /** A command either does something or opens a list of choices. */
  run?: () => void;
  opens?: OptionList;
  /** The list this choice belongs to. */
  list?: OptionList;
  current?: boolean;
  nav?: NavId;
  alert?: boolean;
};

export type CommandContext = {
  onNavigate: (path: string) => void;
  onAddService: () => void;
  onShowMap: () => void;
  onToggleTheme: () => void;
  onViewChange: (view: View) => void;
  onShowDescriptionsChange: (show: boolean) => void;
  onOpenHelp: () => void;
  onLogout: () => void;
  onSelectPage: (id: number) => void;
  setThemeMode: (mode: ThemeMode) => void;
  view: View;
  themeMode: ThemeMode;
  locale: Locale;
  showDescriptions: boolean;
  pages: Page[];
  firstDownService: Service | null;
};

const VIEW_OPTIONS: Record<View, { label: MessageKey; icon: LucideIcon }> = {
  tiles: { label: 'palette.viewCompact', icon: Rows3 },
  list: { label: 'palette.viewList', icon: LayoutList },
  cards: { label: 'palette.viewCards', icon: LayoutGrid },
  grid: { label: 'palette.viewGrid', icon: Grid3x3 },
  table: { label: 'palette.viewTable', icon: Table2 },
};

const SECTION_SYNONYMS: Record<string, MessageKey> = {
  'settings-visual': 'palette.synonyms.visual',
  'settings-pages': 'palette.synonyms.pages',
  'settings-alerts': 'palette.synonyms.alerts',
  'settings-devices': 'palette.synonyms.devices',
  'settings-public': 'palette.synonyms.public',
  'settings-privacy': 'palette.synonyms.privacy',
  'settings-backup': 'palette.synonyms.backup',
  'account-protection': 'palette.synonyms.protection',
  'account-access': 'palette.synonyms.access',
  'account-see': 'palette.synonyms.see',
};

function navigationCommands(context: CommandContext): PaletteCommand[] {
  const playground = isPlaygroundMode();
  const go = (path: string) => () => context.onNavigate(path);
  const commands: PaletteCommand[] = offered(navItems).map((item) => ({
    id: `nav-${item.id}`,
    section: 'navigate',
    label: t(item.label),
    icon: item.icon,
    listed: true,
    nav: item.id,
    run: item.id === 'map' ? context.onShowMap : go(navPath(item.id)),
  }));
  if (!playground)
    commands.push(
      {
        id: 'import-export',
        section: 'navigate',
        label: t('palette.importExport'),
        synonyms: t('palette.synonyms.backup'),
        icon: FileDown,
        listed: true,
        run: go(settingsPath('backup')),
      },
      {
        id: 'account',
        section: 'navigate',
        label: t('nav.account'),
        icon: Settings2,
        listed: true,
        run: go(navPath('account')),
      },
    );
  commands.push({
    id: 'tv',
    section: 'navigate',
    label: t('tv.title'),
    icon: Tv,
    listed: true,
    run: go(TV_PATH),
  });
  return commands;
}

/** Every subsection of Settings and of the account, found by name or by a related word. */
function sectionCommands(context: CommandContext): PaletteCommand[] {
  if (isPlaygroundMode()) return [];
  const all = [
    ...settingsSections.map((section) => ({
      id: `settings-${section.id}`,
      parent: t('nav.settings'),
      title: section.title,
      path: settingsPath(section.id),
      icon: section.icon,
    })),
    ...accountSections.map((section) => ({
      id: `account-${section.id}`,
      parent: t('nav.account'),
      title: section.title,
      // Protection is what the account opens on.
      path: section.id === 'protection' ? accountPath() : accountPath(section.id),
      icon: Settings2,
    })),
  ];
  return all.map(({ id, parent, title, path, icon }) => ({
    id,
    section: 'settings',
    label: `${parent}: ${t(title)}`,
    synonyms: SECTION_SYNONYMS[id] ? t(SECTION_SYNONYMS[id]) : undefined,
    icon,
    listed: false,
    run: () => context.onNavigate(path),
  }));
}

/** The choices behind "Change view", "Change theme" and the like; typing also finds them. */
function optionCommands(context: CommandContext, list: OptionList): PaletteCommand[] {
  const base = { section: 'options', listed: false } as const;
  if (list === 'view') {
    const views: PaletteCommand[] = VIEWS.map((view) => ({
      section: 'options',
      listed: false,
      id: `view-${view}`,
      label: t(VIEW_OPTIONS[view].label),
      icon: VIEW_OPTIONS[view].icon,
      current: context.view === view,
      run: () => context.onViewChange(view),
    }));
    if (context.view === 'cards')
      views.push({
        ...base,
        id: 'view-descriptions',
        label: context.showDescriptions ? t('view.hideDescriptions') : t('view.showDescriptions'),
        icon: LayoutGrid,
        run: () => context.onShowDescriptionsChange(!context.showDescriptions),
      });
    return views;
  }
  if (list === 'theme')
    return THEME_MODES.map((mode) => ({
      section: 'options',
      listed: false,
      id: `theme-${mode}`,
      label: t('palette.themeOption', { name: t(`theme.mode.${mode}`) }),
      synonyms: t('palette.synonyms.theme'),
      icon: SunMoon,
      current: context.themeMode === mode,
      run: () => context.setThemeMode(mode),
    }));
  if (list === 'language')
    return locales.map((locale) => ({
      section: 'options',
      listed: false,
      id: `language-${locale.id}`,
      label: t('palette.languageOption', { name: locale.label }),
      synonyms: t('palette.synonyms.language'),
      icon: Languages,
      current: context.locale === locale.id,
      run: () => setLocale(locale.id),
    }));
  return context.pages.length < 2
    ? []
    : context.pages.map((page) => ({
        section: 'options',
        listed: false,
        id: `page-${page.id}`,
        label: t('palette.pageOption', { name: page.name }),
        icon: PanelsTopLeft,
        run: () => context.onSelectPage(page.id),
      }));
}

function actionCommands(context: CommandContext): PaletteCommand[] {
  const base = { section: 'actions', listed: true } as const;
  const down = context.firstDownService;
  const commands: PaletteCommand[] = [];
  if (down)
    commands.push({
      ...base,
      id: 'jump-offline',
      label: t('palette.jumpOffline', { name: down.name }),
      icon: AlertTriangle,
      alert: true,
      run: () => context.onNavigate(`/services/${down.id}`),
    });
  commands.push(
    { ...base, id: 'add-service', label: t('page.add'), icon: Plus, run: context.onAddService },
    {
      ...base,
      id: 'maintenance',
      label: t('palette.scheduleMaintenance'),
      icon: CalendarClock,
      run: () => context.onNavigate('/maintenance'),
    },
    { ...base, id: 'change-view', label: t('palette.changeView'), icon: LayoutList, opens: 'view' },
    {
      ...base,
      id: 'toggle-theme',
      label: t('palette.theme'),
      synonyms: t('palette.synonyms.theme'),
      icon: Moon,
      run: context.onToggleTheme,
    },
    {
      ...base,
      id: 'change-theme',
      label: t('palette.changeTheme'),
      synonyms: t('palette.synonyms.theme'),
      icon: SunMoon,
      opens: 'theme',
    },
  );
  // The Playground has no server to save a look.
  if (!isPlaygroundMode())
    commands.push({
      ...base,
      id: 'theme-studio',
      label: t('studio.open'),
      icon: Palette,
      run: openThemeStudio,
    });
  if (context.pages.length > 1)
    commands.push({
      ...base,
      id: 'change-page',
      label: t('palette.changePage'),
      icon: PanelsTopLeft,
      opens: 'page',
    });
  commands.push(
    {
      ...base,
      id: 'change-language',
      label: t('palette.changeLanguage'),
      synonyms: t('palette.synonyms.language'),
      icon: Languages,
      opens: 'language',
    },
    {
      ...base,
      id: 'shortcuts',
      label: t('shortcuts.title'),
      icon: Keyboard,
      run: context.onOpenHelp,
    },
  );
  if (!isPlaygroundMode())
    commands.push({
      ...base,
      id: 'logout',
      label: t('app.logout'),
      synonyms: t('palette.synonyms.logout'),
      icon: LogOut,
      run: context.onLogout,
    });
  return commands;
}

export function paletteCommands(context: CommandContext): PaletteCommand[] {
  return [
    ...navigationCommands(context),
    ...toolbox.map((tool) => ({
      id: `tool-${tool.slug}`,
      section: 'tools' as const,
      label: t(tool.titleKey),
      synonyms: `${t(tool.keywordsKey)} ${tool.slug}`,
      icon: Wrench,
      listed: true,
      run: () => context.onNavigate(toolPath(tool.slug)),
    })),
    ...actionCommands(context),
    ...sectionCommands(context),
    ...(['view', 'theme', 'page', 'language'] as const).flatMap((list) =>
      optionCommands(context, list).map((command) => Object.assign(command, { list })),
    ),
  ];
}
