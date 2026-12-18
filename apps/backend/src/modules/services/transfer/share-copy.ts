import { isPrivateHost } from '@homora/utils';
import type { ConfigurationDocument } from './serializer.js';

export type ShareOptions = {
  /** Replace the host and port of private or local addresses with a placeholder. */
  hideHosts: boolean;
  /** Remove the free text of cards (descriptions). */
  removeText: boolean;
  /** Sections left out of the copy. */
  omit: readonly ('widgets' | 'css' | 'monitoring')[];
};
export type UrlChange = 'credentials' | 'query' | 'fragment' | 'host';
export type ShareReport = {
  /** Fields that can carry local data, whatever this copy did to them. */
  fields: string[];
  changed: Record<UrlChange, number>;
  removed: {
    descriptions: number;
    widgets: number;
    connectionNames: number;
    customCss: boolean;
    monitoring: number;
    runbooks: boolean;
    inventory: boolean;
  };
  /** Addresses that changed and so may no longer work as they did. */
  functionLost: {
    name: string;
    field: 'address' | 'check-address' | 'icon' | 'link';
    /** The extra link's own name, when it has one. */
    linkName: string | null;
    changes: UrlChange[];
  }[];
  functionLostTruncated: boolean;
  /** The copy removes what it knows about. It does not find secrets typed into free text. */
  notDetected: true;
};

/** Fields of a configuration file that can hold data of this installation. */
export const LOCAL_DATA_FIELDS = [
  'address',
  'check-address',
  'link-address',
  'icon-address',
  'description',
  'widget-name',
  'widget-settings',
  'connection-name',
  'custom-css',
  'monitoring-names',
  'runbooks',
  'inventory',
] as const;

/** A reserved name that never resolves, so a hidden host cannot point anywhere real. */
export const HIDDEN_HOST = 'local-host.invalid';
const MAX_LISTED = 100;

type Rec = Record<string, unknown>;
const isRec = (value: unknown): value is Rec =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function cleanAddress(raw: string, hideHosts: boolean): { value: string; changes: UrlChange[] } {
  if (!/^https?:\/\//i.test(raw)) return { value: raw, changes: [] };
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { value: raw, changes: [] };
  }
  const changes: UrlChange[] = [];
  if (url.username || url.password) changes.push('credentials');
  if (url.search) changes.push('query');
  if (url.hash) changes.push('fragment');
  const hide = hideHosts && (isPrivateHost(raw) || !url.hostname.includes('.'));
  if (hide) changes.push('host');
  const host = hide ? HIDDEN_HOST : url.host;
  return { value: `${url.protocol}//${host}${url.pathname}`, changes };
}

/**
 * The reviewed copy of an export document: addresses lose credentials, query strings and fragments,
 * runbooks and the inventory never travel, and the rest follows the choices. It returns a new
 * document and what it did; the original is not changed. It does not look for secrets in free text.
 */
export function shareableCopy(
  source: ConfigurationDocument,
  options: ShareOptions,
): { document: Rec; report: ShareReport } {
  const document: Rec = structuredClone({ ...source });
  const report: ShareReport = {
    fields: [...LOCAL_DATA_FIELDS],
    changed: { credentials: 0, query: 0, fragment: 0, host: 0 },
    removed: {
      descriptions: 0,
      widgets: 0,
      connectionNames: 0,
      customCss: false,
      monitoring: 0,
      runbooks: false,
      inventory: false,
    },
    functionLost: [],
    functionLostTruncated: false,
    notDetected: true,
  };
  const clean = (
    holder: Rec,
    key: string,
    name: string,
    field: ShareReport['functionLost'][number]['field'],
    linkName: string | null = null,
  ) => {
    const raw = holder[key];
    if (typeof raw !== 'string') return;
    const { value, changes } = cleanAddress(raw, options.hideHosts);
    if (changes.length === 0) return;
    holder[key] = value;
    for (const change of changes) report.changed[change]++;
    if (report.functionLost.length < MAX_LISTED)
      report.functionLost.push({ name, field, linkName, changes });
    else report.functionLostTruncated = true;
  };
  for (const group of Array.isArray(document.groups) ? document.groups : []) {
    if (!isRec(group) || !Array.isArray(group.services)) continue;
    for (const card of group.services) {
      if (!isRec(card)) continue;
      const name = typeof card.name === 'string' ? card.name : '';
      clean(card, 'url', name, 'address');
      clean(card, 'checkUrl', name, 'check-address');
      clean(card, 'icon', name, 'icon');
      if (options.removeText && typeof card.description === 'string') {
        delete card.description;
        report.removed.descriptions++;
      }
      for (const link of Array.isArray(card.links) ? card.links : []) {
        if (!isRec(link)) continue;
        clean(
          link,
          'url',
          name,
          'link',
          typeof link.name === 'string' && link.name ? link.name : null,
        );
      }
    }
  }
  // Runbooks and the inventory describe the network itself: a shared copy never carries them.
  report.removed.runbooks = document.runbooks !== undefined;
  report.removed.inventory = document.inventory !== undefined;
  delete document.runbooks;
  delete document.inventory;
  const omitted = new Set(options.omit);
  if (Array.isArray(document.widgets)) {
    for (const widget of document.widgets) {
      if (isRec(widget) && widget.source !== undefined) {
        delete widget.source;
        report.removed.connectionNames++;
      }
    }
    if (omitted.has('widgets')) {
      report.removed.widgets = document.widgets.length;
      delete document.widgets;
      delete document.summaryLayouts;
    }
  }
  if (omitted.has('css') && document.customCss !== undefined) {
    report.removed.customCss = true;
    delete document.customCss;
  }
  if (omitted.has('monitoring')) {
    for (const key of ['capacity', 'heartbeats']) {
      const section = document[key];
      if (Array.isArray(section)) report.removed.monitoring += section.length;
      delete document[key];
    }
  }
  return { document, report };
}
