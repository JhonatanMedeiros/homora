import type { ComponentType } from 'react';
import type { Service } from '@homora/shared';
import type { MessageKey } from '@/i18n';

/** Grouping shown in the catalog. The order is the filter order. */
export const toolCategories = ['network', 'storage', 'time', 'text', 'sharing'] as const;
export type ToolCategory = (typeof toolCategories)[number];

/** What the catalog and the command palette need without loading a tool. */
export type ToolMeta = {
  id: string;
  slug: string;
  category: ToolCategory;
  titleKey: MessageKey;
  descriptionKey: MessageKey;
  keywordsKey: MessageKey;
};

export type ToolModule = { default: ComponentType<{ services: readonly Service[] }> };

/** A lazy tool. `load` stays out of the dashboard download until the tool opens. */
export type ToolEntry = ToolMeta & { load: () => Promise<ToolModule> };

/**
 * Tools register here, one entry each. Keep loaders as dynamic imports so optional parsers stay
 * out of the first signed-in download.
 */
export const toolbox: readonly ToolEntry[] = [
  {
    id: 'cidr',
    slug: 'cidr',
    category: 'network',
    titleKey: 'tools.cidr.title',
    descriptionKey: 'tools.cidr.description',
    keywordsKey: 'tools.cidr.keywords',
    load: () => import('./cidr/cidr-tool'),
  },
  {
    id: 'storage',
    slug: 'storage',
    category: 'storage',
    titleKey: 'tools.storage.title',
    descriptionKey: 'tools.storage.description',
    keywordsKey: 'tools.storage.keywords',
    load: () => import('./storage/storage-tool'),
  },
  {
    id: 'cron',
    slug: 'cron',
    category: 'time',
    titleKey: 'tools.cron.title',
    descriptionKey: 'tools.cron.description',
    keywordsKey: 'tools.cron.keywords',
    load: () => import('./cron/cron-tool'),
  },
  {
    id: 'timestamp',
    slug: 'timestamp',
    category: 'time',
    titleKey: 'tools.timestamp.title',
    descriptionKey: 'tools.timestamp.description',
    keywordsKey: 'tools.timestamp.keywords',
    load: () => import('./timestamp/timestamp-tool'),
  },
  {
    id: 'json',
    slug: 'json',
    category: 'text',
    titleKey: 'tools.json.title',
    descriptionKey: 'tools.json.description',
    keywordsKey: 'tools.json.keywords',
    load: () => import('./json/json-tool'),
  },
  {
    id: 'yaml',
    slug: 'yaml',
    category: 'text',
    titleKey: 'tools.yaml.title',
    descriptionKey: 'tools.yaml.description',
    keywordsKey: 'tools.yaml.keywords',
    load: () => import('./yaml/yaml-tool'),
  },
  {
    id: 'regex',
    slug: 'regex',
    category: 'text',
    titleKey: 'tools.regex.title',
    descriptionKey: 'tools.regex.description',
    keywordsKey: 'tools.regex.keywords',
    load: () => import('./regex/regex-tool'),
  },
  {
    id: 'compose',
    slug: 'compose',
    category: 'text',
    titleKey: 'tools.compose.title',
    descriptionKey: 'tools.compose.description',
    keywordsKey: 'tools.compose.keywords',
    load: () => import('./compose/compose-tool'),
  },
  {
    id: 'qr',
    slug: 'qr',
    category: 'sharing',
    titleKey: 'tools.qr.title',
    descriptionKey: 'tools.qr.description',
    keywordsKey: 'tools.qr.keywords',
    load: () => import('./qr/qr-tool'),
  },
];

const bySlug = new Map(toolbox.map((tool) => [tool.slug, tool]));

export function findTool(slug: string | undefined): ToolEntry | undefined {
  return slug ? bySlug.get(slug) : undefined;
}

/** A single safe path segment. Unknown slugs that match still render the catalog fallback. */
export function isToolSlug(slug: string | undefined): boolean {
  return /^[a-z0-9-]{1,32}$/u.test(slug ?? '');
}

export const toolsPath = '/tools';

export function toolPath(slug: string): string {
  return `${toolsPath}/${slug}`;
}
