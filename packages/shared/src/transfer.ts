/** Columns a group may span on the Home. */
export const MAX_GROUP_COLUMNS = 6;
export const MAX_TRANSFER_CHARS = 1_000_000;
/**
 * What the import requests may weigh on the wire. The file is sent inside JSON, where quotes and
 * line breaks cost two bytes each, so the document limit above fits only with room to spare. The
 * API and the bundled nginx both accept this much.
 */
export const MAX_TRANSFER_BODY_BYTES = 2 * 1024 * 1024;
/** Room kept for the other fields of the import requests. */
const TRANSFER_BODY_MARGIN = 4096;

/** Whether a document can be imported: within the document limit and small enough once encoded. */
export function fitsTransfer(content: string): boolean {
  if (content.length > MAX_TRANSFER_CHARS) return false;
  const encoded = new TextEncoder().encode(JSON.stringify({ content, source: 'homora' })).length;
  return encoded <= MAX_TRANSFER_BODY_BYTES - TRANSFER_BODY_MARGIN;
}

export type TransferSource = 'homora' | 'homepage' | 'dashy';
export const TRANSFER_SOURCES: readonly TransferSource[] = ['homora', 'homepage', 'dashy'];

/** Stable codes: the UI translates them; the server returns no language-specific text. */
export const ISSUE_CODES = [
  'heartbeat-invalid',
  'heartbeat-duplicate',
  'heartbeat-service-missing',
  'capacity-invalid',
  'capacity-review',
  'capacity-limit',
  'capacity-duplicate',
  'alias-ignored',
  'alias-conflict',
  'invalid-syntax',
  'invalid-document',
  'unsupported-version',
  'too-many-groups',
  'too-many-services',
  'invalid-group',
  'invalid-service',
  'invalid-name',
  'invalid-url',
  'icon-ignored',
  'icon-missing',
  'duplicate-in-file',
  'service-name-differs',
  'icon-unsupported',
  'columns-ignored',
  'open-target-ignored',
  'link-ignored',
  'link-limit',
  'check-ignored',
  'widget-ignored',
  'widget-source-unavailable',
  'widget-invalid',
  'widget-limit',
  'widget-page-limit',
  'summary-layout-invalid',
  'pages-ignored',
  'page-invalid',
  'page-limit',
  'page-name-collision',
  'group-renamed',
  'runbook-invalid',
  'runbook-secret',
  'runbook-conflict',
  'runbook-monitor-unresolved',
  'runbook-reference-unresolved',
  'inventory-invalid',
  'inventory-house-invalid',
] as const;
export type IssueCode = (typeof ISSUE_CODES)[number];

export type ImportIssue = { path: string; code: IssueCode; severity: 'error' | 'warning' };

/** Why something of an inventory section is not added as the file says. */
export const INVENTORY_NOTICES = [
  'reused',
  'not-added',
  'monitor-missing',
  'source-reconnect',
  'possible-duplicate',
  'network-profile-skipped',
  /** A floor came in without one of its access points; `item` is the record left out. */
  'house-point-skipped',
  /** The same, for a record that is neither here nor in the file, so it has no name. */
  'house-point-unknown',
  'house-floor-limit',
] as const;
export type InventoryNoticeCode = (typeof INVENTORY_NOTICES)[number];

export type InventoryImportReport = {
  records: {
    uid: string;
    type: 'asset' | 'diagram';
    name: string;
    status: 'new' | 'existing' | 'copy';
  }[];
  notices: { code: InventoryNoticeCode; name: string; item?: string }[];
};

export type ImportPlan = {
  inventory?: InventoryImportReport;
  /** `conflict`: a runbook with that id or title says something else; nothing is overwritten. */
  runbooks?: { title: string; status: 'new' | 'duplicate' | 'conflict' }[];
  heartbeats?: { name: string; status: 'new' | 'duplicate' }[];
  groups: { name: string; status: 'new' | 'existing'; page?: string }[];
  /** Pages the file asks for, and whether they exist already. */
  /** `no-room`: the installation already has the most pages, so this one is not created. */
  pages: { name: string; status: 'new' | 'existing' | 'no-room' }[];
  services: {
    group: string;
    name: string;
    url: string;
    alias?: string;
    status: 'new' | 'duplicate';
  }[];
  widgets: { page: string; name: string; type: string; status: 'new' | 'skipped' }[];
  issues: ImportIssue[];
  summary: {
    newHeartbeats?: number;
    newRunbooks?: number;
    newInventory?: number;
    /** Capacity settings that would be added, always inactive until a person maps a source. */
    newCapacity?: number;
    newGroups: number;
    newPages: number;
    newServices: number;
    newWidgets: number;
    duplicates: number;
    errors: number;
    warnings: number;
  };
};
