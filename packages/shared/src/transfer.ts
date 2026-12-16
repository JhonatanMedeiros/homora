/** Columns a group may span on the Home. */
export const MAX_GROUP_COLUMNS = 6;
export const MAX_TRANSFER_CHARS = 1_000_000;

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
  'summary-layout-invalid',
  'pages-ignored',
  'page-invalid',
  'page-limit',
  'group-renamed',
  'runbook-invalid',
  'runbook-secret',
  'runbook-conflict',
  'runbook-monitor-unresolved',
  'runbook-reference-unresolved',
  'inventory-invalid',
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
] as const;
export type InventoryNoticeCode = (typeof INVENTORY_NOTICES)[number];

export type InventoryImportReport = {
  records: {
    uid: string;
    type: 'asset' | 'diagram';
    name: string;
    status: 'new' | 'existing' | 'copy';
  }[];
  notices: { code: InventoryNoticeCode; name: string }[];
};

export type ImportPlan = {
  inventory?: InventoryImportReport;
  /** `conflict`: a runbook with that id or title says something else; nothing is overwritten. */
  runbooks?: { title: string; status: 'new' | 'duplicate' | 'conflict' }[];
  heartbeats?: { name: string; status: 'new' | 'duplicate' }[];
  groups: { name: string; status: 'new' | 'existing'; page?: string }[];
  /** Pages the file asks for, and whether they exist already. */
  pages: { name: string; status: 'new' | 'existing' }[];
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
    newGroups: number;
    newPages: number;
    newServices: number;
    newWidgets: number;
    duplicates: number;
    errors: number;
    warnings: number;
  };
};
