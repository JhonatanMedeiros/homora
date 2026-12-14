/** Vocabulary and limits of the physical inventory, shared by the API, the web and agents. */

export const ASSET_KINDS = ['equipment', 'component'] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

/** Where an item is in its life. Installation, placement and availability are tracked apart. */
export const ASSET_LIFECYCLES = ['planned', 'active', 'repair', 'retired'] as const;
export type AssetLifecycle = (typeof ASSET_LIFECYCLES)[number];

/** Categories every installation starts with; their names are translated by key. */
export const STARTER_CATEGORIES = [
  { key: 'server', kind: 'equipment' },
  { key: 'mini-pc', kind: 'equipment' },
  { key: 'nas', kind: 'equipment' },
  { key: 'network', kind: 'equipment' },
  { key: 'ups', kind: 'equipment' },
  { key: 'disk', kind: 'component' },
  { key: 'memory', kind: 'component' },
  { key: 'expansion-card', kind: 'component' },
] as const;

export const INVENTORY_LIMITS = {
  assets: 5000,
  categories: 100,
  fields: 40,
  specs: 60,
  locations: 500,
  locationDepth: 8,
  racks: 100,
  rackHeight: 100,
  monitorLinks: 20,
  maintenancePerAsset: 500,
  networks: 50,
  vlans: 500,
  subnets: 500,
  addresses: 20_000,
  energyEntries: 500,
  energyPeriodDays: 3660,
  importRows: 500,
  diagrams: 100,
  diagramNodes: 500,
  diagramEdges: 1000,
  annotation: 1000,
  /** How far from the origin, in diagram units, a node may be put. */
  diagramExtent: 100_000,
  name: 120,
  text: 120,
  identifier: 120,
  notes: 4000,
  specLabel: 60,
  specUnit: 20,
  specValue: 200,
  search: 120,
  pageSize: 25,
} as const;

/** Days ahead at which a warranty or a scheduled review counts as approaching. */
export const WARRANTY_SOON_DAYS = 60;
export const REVIEW_SOON_DAYS = 30;

export const WARRANTY_STATES = ['valid', 'expiring', 'expired', 'unknown'] as const;
export type WarrantyState = (typeof WARRANTY_STATES)[number];
export const REVIEW_STATES = ['none', 'scheduled', 'due', 'overdue'] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];
export const INSTALLATION_FILTERS = ['installed', 'spare', 'racked', 'unracked'] as const;
export type InstallationFilter = (typeof INSTALLATION_FILTERS)[number];

export type SpecValue = { key: string; label: string; unit: string; value: string };
export type CategoryField = { key: string; label: string; unit: string };

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/u;

/** A calendar date with no time or zone, as `YYYY-MM-DD`; rejects days that do not exist. */
export function isDateOnly(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = DATE_ONLY.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < 1970 || year > 9999) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export const dayNumber = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
export const dateOfDay = (day: number) => new Date(day * 86_400_000).toISOString().slice(0, 10);
export const addDays = (date: string, days: number) => dateOfDay(dayNumber(date) + days);

export function warrantyState(until: string | null, today: string): WarrantyState {
  if (!until) return 'unknown';
  if (until < today) return 'expired';
  return until <= addDays(today, WARRANTY_SOON_DAYS) ? 'expiring' : 'valid';
}

export function reviewState(next: string | null, today: string): ReviewState {
  if (!next) return 'none';
  if (next < today) return 'overdue';
  return next <= addDays(today, REVIEW_SOON_DAYS) ? 'due' : 'scheduled';
}

/** Minor units a currency uses (2 for most, 0 for JPY, 3 for KWD). */
export function currencyDigits(currency: string): number {
  return (
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  );
}

export const isCurrencyCode = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[A-Z]{3}$/u.test(value) &&
  Intl.supportedValuesOf('currency').includes(value);

/**
 * A decimal amount typed by a person as an exact integer of minor units. Returns null when the
 * text is not a plain non-negative number or has more decimals than the currency holds.
 */
export function toMinorUnits(text: string, digits: number): number | null {
  const match = /^(\d{1,12})(?:\.(\d*))?$/u.exec(text.trim());
  if (!match) return null;
  const fraction = match[2] ?? '';
  if (fraction.length > digits) return null;
  const value = Number(`${match[1]}${fraction.padEnd(digits, '0')}`);
  return Number.isSafeInteger(value) ? value : null;
}

export function fromMinorUnits(minor: number, digits: number): string {
  if (digits === 0) return String(minor);
  const text = String(minor).padStart(digits + 1, '0');
  return `${text.slice(0, -digits)}.${text.slice(-digits)}`;
}
