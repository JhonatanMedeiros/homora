import {
  MAX_TRANSFER_CHARS,
  type ImportIssue,
  type ImportPlan,
  type IssueCode,
  type Appearance,
  type CheckType,
  type LinkColor,
  type OpenTarget,
  type PortableCapacity,
} from '@homora/shared';
import type { InventorySection, PortableHeartbeat, PortableRunbook } from '@homora/contracts';
export type { PortableHeartbeat } from '@homora/contracts';

export { MAX_TRANSFER_CHARS, type ImportIssue, type ImportPlan, type IssueCode };

/**
 * Homora export format version. Version 2 added pages (`pages` and a `page` on each group);
 * version 3 adds page widgets; version 4 adds the extra addresses of a service (`links`, each with
 * its type by name and color); version 5 adds service aliases; version 7 adds the customized
 * Summary of each page (`summaryLayouts`); version 8 adds portable capacity settings; version 10 adds runbooks
 * (`runbooks`); version 11 adds the physical inventory (`inventory`); version 12 names uploaded
 * icons by content (`upload-sha256:`); version 13 adds the periods records were out of use
 * (`inventory.stoppages`); version 14 adds network device profiles (`inventory.devices`); version 15
 * adds manual topology links (`inventory.links`), where the internet enters among them; version 16
 * adds the type a person stated for a network device (`deviceType`); version 17 adds the floor plan
 * of the house (`inventory.house`).
 * Older versions remain readable; version 1 groups go to the first page.
 */
export const TRANSFER_VERSION = 9;
/** Only files that carry runbooks need it, so other exports stay readable by older releases. */
export const RUNBOOKS_TRANSFER_VERSION = 10;
/**
 * Files that carry the inventory. Version 13 is needed by any inventory file, because older releases
 * refuse the stoppage periods it now carries rather than drop them.
 */
export const INVENTORY_TRANSFER_VERSION = 13;
/** Only an inventory that carries network devices needs it. */
export const DEVICES_TRANSFER_VERSION = 14;
/** Only an inventory that carries manual topology links needs it. */
export const TOPOLOGY_TRANSFER_VERSION = 15;
/** Only a network device whose type somebody stated needs it. */
export const DEVICE_TYPE_TRANSFER_VERSION = 16;
/** Only an inventory with a floor plan of the house needs it. */
export const HOUSE_TRANSFER_VERSION = 17;
/** Only files whose cards show uploaded icons need it. */
export const ICONS_TRANSFER_VERSION = 12;
export const READABLE_TRANSFER_VERSIONS: readonly unknown[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17,
];
export const MAX_GROUPS = 200;
export const MAX_SERVICES = 1000;
/**
 * Flow collections (`[` and `{`) a document may open. Deeply nested garbage makes the YAML parser
 * spend hundreds of milliseconds on the only thread; real exports use a small fraction of this.
 */
export const MAX_FLOW_OPENERS = 20_000;
/** An extra address in a file. Its type travels by name and color, never by id. */
export type ImportedLink = {
  url: string;
  name: string;
  openTarget?: OpenTarget;
  type?: { name: string; color: LinkColor };
};
export type ImportedService = {
  alias?: string;
  name: string;
  url: string;
  description: string;
  icon: string;
  allowPrivate: boolean;
  openTarget?: OpenTarget;
  checkType?: CheckType;
  checkInterval?: number;
  expectedStatus?: string;
  checkPath?: string;
  checkUrl?: string;
  checkMatch?: string;
  links?: ImportedLink[];
  pinned?: true;
};
export type ImportedGroup = {
  name: string;
  columns?: number;
  /** Name of the page the group belongs to in the file (Homora files only). */
  page?: string;
  services: ImportedService[];
};
export type PortableWidget = {
  size?: 'normal' | 'wide';
  page: string;
  type: string;
  name: string;
  config: unknown;
  source?: { type: string; name: string };
};
/** A Summary entry in a file: a widget by its place in `widgets`. */
export type PortableSummaryItem = {
  widget: number;
  width?: number;
  height?: number;
};
export type PortableSummaryLayout = {
  page: string;
  desktop?: PortableSummaryItem[];
  phone?: PortableSummaryItem[];
};

export type ImportDocument = {
  inventory?: InventorySection;
  runbooks?: PortableRunbook[];
  heartbeats?: PortableHeartbeat[];
  groups: ImportedGroup[];
  capacity?: PortableCapacity[];
  pages?: string[];
  widgets?: PortableWidget[];
  summaryLayouts?: PortableSummaryLayout[];
  /** For each of `widgets`, its place in the file; kept when layouts need to find it. */
  widgetRefs?: number[];
  hasSummaryWidgets?: true;
};

export type ParsedImport = { document: ImportDocument; issues: ImportIssue[] };

/** Instance look and feel that travels in an export. The background picture does not. */
export type ExportedSettings = {
  inventory?: InventorySection;
  runbooks?: PortableRunbook[];
  capacity?: PortableCapacity[];
  heartbeats?: PortableHeartbeat[];
  appearance?: Appearance;
  customCss?: { enabled: boolean; css: string };
};
