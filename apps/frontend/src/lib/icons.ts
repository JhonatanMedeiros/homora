import { BRAND_ICON_NAMES } from '@homora/icons';
import { uploadedIconId } from '@homora/shared';
import { remoteImagesAllowed } from './runtime-mode';
import {
  Server,
  HardDrive,
  Database,
  Cloud,
  Shield,
  ShieldCheck,
  Lock,
  KeyRound,
  Network,
  Router,
  Wifi,
  Globe,
  Cpu,
  MemoryStick,
  Monitor,
  Tv,
  Laptop,
  Smartphone,
  Tablet,
  Printer,
  Camera,
  Video,
  Film,
  Clapperboard,
  Music,
  Headphones,
  Radio,
  Podcast,
  Book,
  BookOpen,
  Library,
  Image,
  Images,
  Gamepad2,
  Download,
  Upload,
  Folder,
  FileText,
  NotebookPen,
  Calendar,
  Clock,
  Mail,
  MessageCircle,
  MessagesSquare,
  Rss,
  Bot,
  BrainCircuit,
  Terminal,
  Code,
  GitBranch,
  Container,
  Boxes,
  Package,
  Activity,
  ChartLine,
  Gauge,
  Thermometer,
  Zap,
  Plug,
  Lightbulb,
  House,
  Building2,
  MapPin,
  ShoppingCart,
  Wallet,
  ReceiptText,
  CreditCard,
  Users,
  User,
  Settings,
  Wrench,
  Cog,
  Bell,
  Search,
  Star,
  Heart,
  Bookmark,
  Link,
  QrCode,
  SlidersHorizontal,
  ToggleLeft,
  Power,
  RefreshCw,
  Archive,
  Trash2,
  ChartBar,
  Rocket,
  Flame,
  Droplets,
  Sun,
  Moon,
  Cctv,
  Speaker,
  Airplay,
  Cast,
  TvMinimal,
  type LucideIcon,
} from 'lucide-react';

/**
 * Built-in icons that a service can use with `lucide:name`. The list is curated (homelab-focused)
 * to avoid loading the entire library in the browser.
 */
export const iconRegistry: Record<string, LucideIcon> = {
  server: Server,
  'hard-drive': HardDrive,
  database: Database,
  cloud: Cloud,
  shield: Shield,
  'shield-check': ShieldCheck,
  lock: Lock,
  'key-round': KeyRound,
  network: Network,
  router: Router,
  wifi: Wifi,
  globe: Globe,
  cpu: Cpu,
  'memory-stick': MemoryStick,
  monitor: Monitor,
  tv: Tv,
  laptop: Laptop,
  smartphone: Smartphone,
  tablet: Tablet,
  printer: Printer,
  camera: Camera,
  video: Video,
  film: Film,
  clapperboard: Clapperboard,
  music: Music,
  headphones: Headphones,
  radio: Radio,
  podcast: Podcast,
  book: Book,
  'book-open': BookOpen,
  library: Library,
  image: Image,
  images: Images,
  'gamepad-2': Gamepad2,
  download: Download,
  upload: Upload,
  folder: Folder,
  'file-text': FileText,
  'notebook-pen': NotebookPen,
  calendar: Calendar,
  clock: Clock,
  mail: Mail,
  'message-circle': MessageCircle,
  'messages-square': MessagesSquare,
  rss: Rss,
  bot: Bot,
  'brain-circuit': BrainCircuit,
  terminal: Terminal,
  code: Code,
  'git-branch': GitBranch,
  container: Container,
  boxes: Boxes,
  package: Package,
  activity: Activity,
  'chart-line': ChartLine,
  gauge: Gauge,
  thermometer: Thermometer,
  zap: Zap,
  plug: Plug,
  lightbulb: Lightbulb,
  house: House,
  'building-2': Building2,
  'map-pin': MapPin,
  'shopping-cart': ShoppingCart,
  wallet: Wallet,
  'receipt-text': ReceiptText,
  'credit-card': CreditCard,
  users: Users,
  user: User,
  settings: Settings,
  wrench: Wrench,
  cog: Cog,
  bell: Bell,
  search: Search,
  star: Star,
  heart: Heart,
  bookmark: Bookmark,
  link: Link,
  'qr-code': QrCode,
  'sliders-horizontal': SlidersHorizontal,
  'toggle-left': ToggleLeft,
  power: Power,
  'refresh-cw': RefreshCw,
  archive: Archive,
  'trash-2': Trash2,
  'chart-bar': ChartBar,
  rocket: Rocket,
  flame: Flame,
  droplets: Droplets,
  sun: Sun,
  moon: Moon,
  cctv: Cctv,
  speaker: Speaker,
  airplay: Airplay,
  cast: Cast,
  'tv-minimal': TvMinimal,
};

export const iconNames = Object.keys(iconRegistry);

const brandNames: ReadonlySet<string> = new Set(BRAND_ICON_NAMES);
export const brandIconNames: readonly string[] = BRAND_ICON_NAMES;
export const brandIconUrl = (name: string) => {
  const base = (import.meta.env?.BASE_URL || '/').replace(/\/?$/, '/');
  return `${base}brand-icons/${name}.svg`;
};

/** Use the service origin only; never include credentials, paths, or query parameters. */
export function faviconUrl(serviceUrl: string): string | null {
  if (!remoteImagesAllowed()) return null;
  try {
    const url = new URL(serviceUrl);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return new URL('/favicon.ico', url.origin).href;
  } catch {
    return null;
  }
}

const compact = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
const brandByCompactName = new Map(BRAND_ICON_NAMES.map((name) => [compact(name), name]));

/** Brand logo matching the service name (ignores casing, spaces, and hyphens). */
export function suggestBrandIcon(serviceName: string): string | null {
  const key = compact(serviceName);
  return key ? (brandByCompactName.get(key) ?? null) : null;
}

/** How an icon value will be rendered. */
export function iconKind(
  value: string,
): 'empty' | 'lucide' | 'brand' | 'image' | 'upload' | 'text' {
  if (!value) return 'empty';
  if (value.startsWith('upload:')) return uploadedIconId(value) === null ? 'empty' : 'upload';
  if (value.startsWith('lucide:')) return 'lucide';
  if (value.startsWith('brand:'))
    return brandNames.has(value.slice('brand:'.length)) ? 'brand' : 'empty';
  if (/^https?:\/\//i.test(value)) return 'image';
  return 'text';
}

const brandTints = new Map<string, string>();
for (const [tint, names] of Object.entries({
  'bg-info/14': [
    'nextcloud',
    'docker',
    'home-assistant',
    'bitwarden',
    'kubernetes',
    'portainer',
    'sonarr',
    'syncthing',
    'postgresql',
    'traefik',
  ],
  'bg-link-violet/14': ['jellyfin', 'jellyseerr', 'overseerr'],
  'bg-link-pink/14': ['immich', 'pi-hole', 'redis', 'n8n', 'node-red'],
  'bg-link-teal/14': ['adguard-home', 'gitea', 'nginx', 'emby', 'mongodb', 'uptime-kuma'],
  'bg-primary/15': [
    'plex',
    'radarr',
    'grafana',
    'proxmox',
    'audiobookshelf',
    'gitlab',
    'prometheus',
    'cloudflare',
  ],
})) {
  for (const name of names) brandTints.set(`brand:${name}`, tint);
}

export function serviceIconTint(icon?: string) {
  return icon && brandTints.get(icon);
}
