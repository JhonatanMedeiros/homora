import type { MessageKey } from '@/i18n';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import {
  Activity,
  Boxes,
  Bot,
  BellRing,
  BookOpen,
  CalendarClock,
  Cable,
  Gauge,
  House,
  HeartPulse,
  LayoutGrid,
  Radar,
  Server,
  Settings,
  Waypoints,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

export type Tab =
  | 'home'
  | 'services'
  | 'network'
  | 'maintenance'
  | 'capacity'
  | 'probes'
  | 'heartbeats'
  | 'integrations'
  | 'agents'
  | 'activity'
  | 'alerts'
  | 'knowledge'
  | 'inventory'
  | 'tools'
  | 'settings'
  | 'account';

/** A place in the navigation. The map is a way of arranging Services, so it is not a tab. */
export type NavId = Tab | 'map';

export type NavItem = { id: Exclude<NavId, 'account'>; label: MessageKey; icon: LucideIcon };

/** Every destination, in the order the command palette lists them. The account has its own menu. */
export const navItems: NavItem[] = [
  { id: 'home', label: 'nav.home', icon: House },
  { id: 'services', label: 'nav.services', icon: LayoutGrid },
  { id: 'map', label: 'nav.map', icon: Waypoints },
  { id: 'network', label: 'nav.network', icon: Cable },
  { id: 'maintenance', label: 'nav.maintenance', icon: CalendarClock },
  { id: 'capacity', label: 'nav.capacity', icon: Gauge },
  { id: 'inventory', label: 'nav.inventory', icon: Boxes },
  { id: 'probes', label: 'nav.probes', icon: Radar },
  { id: 'heartbeats', label: 'nav.heartbeats', icon: HeartPulse },
  { id: 'integrations', label: 'nav.integrations', icon: Server },
  { id: 'agents', label: 'nav.agents', icon: Bot },
  { id: 'activity', label: 'nav.activity', icon: Activity },
  { id: 'alerts', label: 'nav.alertCenter', icon: BellRing },
  { id: 'knowledge', label: 'nav.knowledge', icon: BookOpen },
  { id: 'tools', label: 'nav.tools', icon: Wrench },
  { id: 'settings', label: 'nav.settings', icon: Settings },
];

const pick = (ids: NavItem['id'][]) => ids.map((id) => navItems.find((item) => item.id === id)!);

export type SidebarHub = {
  id: string;
  label: MessageKey;
  icon: LucideIcon;
  target: NavId;
  matches: NavId[];
};

/**
 * The desktop sidebar hubs: 7 focused destinations in two groups, plus Settings pinned at the end.
 * Sub-sections inside Monitoring and Infrastructure switch cleanly in the top header bar.
 */
export const sidebarPrimaryHubs: SidebarHub[] = [
  { id: 'home', label: 'nav.home', icon: House, target: 'home', matches: ['home'] },
  {
    id: 'services',
    label: 'nav.services',
    icon: LayoutGrid,
    target: 'services',
    matches: ['services', 'map'],
  },
];

export const sidebarOpsHubs: SidebarHub[] = [
  { id: 'network', label: 'nav.network', icon: Cable, target: 'network', matches: ['network'] },
  {
    id: 'monitoring',
    label: 'nav.monitoring',
    icon: Activity,
    target: 'alerts',
    matches: ['alerts', 'capacity', 'probes', 'heartbeats', 'maintenance', 'activity', 'knowledge'],
  },
  {
    id: 'infrastructure',
    label: 'nav.infrastructure',
    icon: Server,
    target: 'integrations',
    matches: ['integrations', 'inventory'],
  },
  { id: 'agents', label: 'nav.agents', icon: Bot, target: 'agents', matches: ['agents'] },
  { id: 'tools', label: 'nav.tools', icon: Wrench, target: 'tools', matches: ['tools'] },
];

export const sidebarSettingsHub: SidebarHub = {
  id: 'settings',
  label: 'nav.settings',
  icon: Settings,
  target: 'settings',
  matches: ['settings'],
};

/** The phone's bottom bar; everything else is grouped under "More". */
export const primaryNavItems = pick(['home', 'services', 'agents']);
export const moreNavItems = pick([
  'network',
  'maintenance',
  'map',
  'alerts',
  'capacity',
  'probes',
  'heartbeats',
  'activity',
  'knowledge',
  'integrations',
  'inventory',
  'tools',
  'settings',
]);

export type MoreNavGroup = { label: MessageKey; items: NavItem[] };

export const moreNavGroups: MoreNavGroup[] = [
  { label: 'nav.services', items: pick(['map']) },
  {
    label: 'nav.monitoring',
    items: pick([
      'network',
      'alerts',
      'capacity',
      'probes',
      'heartbeats',
      'maintenance',
      'activity',
      'knowledge',
    ]),
  },
  { label: 'nav.infrastructure', items: pick(['integrations', 'inventory']) },
  { label: 'nav.system', items: pick(['tools', 'settings']) },
];

/** The static Playground simulates neither inventory nor network data, so it offers no way in. */
export const offered = (items: NavItem[]) =>
  isPlaygroundMode() ? items.filter((item) => !['inventory', 'network'].includes(item.id)) : items;

export const networkSections = [
  'overview',
  'devices',
  'topology',
  'traffic',
  'internet',
  'wifi',
  'house',
  'events',
] as const;
export type NetworkSection = (typeof networkSections)[number];
export const isNetworkSection = (value: string): value is NetworkSection =>
  (networkSections as readonly string[]).includes(value);

/** Sub-sections rendered in the top bar for multi-screen sidebar hubs. */
export const monitoringSections = pick([
  'alerts',
  'capacity',
  'probes',
  'heartbeats',
  'maintenance',
  'activity',
  'knowledge',
]);
export const infrastructureSections = pick(['integrations', 'inventory']);

/** The two primary workspace views, which use the wide layout and render their own health pill. */
export const isHomeSection = (tab: Tab) => tab === 'home' || tab === 'services';

export const isMonitoringSection = (tab: Tab) =>
  tab === 'alerts' ||
  tab === 'capacity' ||
  tab === 'probes' ||
  tab === 'heartbeats' ||
  tab === 'maintenance' ||
  tab === 'activity' ||
  tab === 'knowledge';

export const isInfrastructureSection = (tab: Tab) => tab === 'integrations' || tab === 'inventory';

export function headerSectionsFor(
  tab: Tab,
): { hub: 'monitoring' | 'infrastructure'; label: MessageKey; items: NavItem[] } | null {
  if (isMonitoringSection(tab))
    return { hub: 'monitoring', label: 'nav.monitoringSections', items: monitoringSections };
  if (isInfrastructureSection(tab)) {
    const items = offered(infrastructureSections);
    if (items.length <= 1) return null;
    return { hub: 'infrastructure', label: 'nav.infrastructureSections', items };
  }
  return null;
}

/** Router path of a destination. The map shares the Services path. */
export function navPath(id: NavId): string {
  if (id === 'home') return '/';
  if (id === 'map') return '/services';
  if (
    id === 'tools' ||
    id === 'services' ||
    id === 'maintenance' ||
    id === 'account' ||
    id === 'inventory' ||
    id === 'network'
  )
    return `/${id}`;
  return `/manage/${id}`;
}
