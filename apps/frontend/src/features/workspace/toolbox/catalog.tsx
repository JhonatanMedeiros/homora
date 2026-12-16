import { useState } from 'react';
import { Button } from '@homora/ui/button';
import { Input } from '@homora/ui/input';
import { PageHeader } from '@/components/page-header';
import { UnderlineTabs } from '@/components/underline-tabs';
import { t } from '@/i18n';
import { filterCatalog } from './catalog-filter';
import { toolCategories, toolbox, type ToolCategory, type ToolEntry } from './registry';
import { ToolGroup } from './tool-group';
import { useFavorites } from './use-favorites';

const categories = ['all', ...toolCategories] as const;
type Category = (typeof categories)[number];

function label(category: Category): string {
  if (category === 'all') return t('tools.category.all');
  const key = {
    network: 'tools.category.network',
    storage: 'tools.category.storage',
    time: 'tools.category.time',
    text: 'tools.category.text',
    sharing: 'tools.category.sharing',
  } as const satisfies Record<ToolCategory, string>;
  return t(key[category]);
}

/** Searchable catalog. Favorites are per account in this browser; the search is not stored. */
export function ToolCatalog({
  accountEmail,
  tools = toolbox,
}: {
  accountEmail: string | null;
  tools?: readonly ToolEntry[];
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('all');
  const favorites = useFavorites(accountEmail);
  const localized = tools.map((tool) => ({
    ...tool,
    title: t(tool.titleKey),
    description: t(tool.descriptionKey),
    keywords: t(tool.keywordsKey),
  }));
  const matches = filterCatalog(localized, query, category);
  const favoriteSet = new Set(favorites.ids);
  const favoriteMatches = matches.filter((tool) => favoriteSet.has(tool.id));
  const others = matches.filter((tool) => !favoriteSet.has(tool.id));
  const reset = () => {
    setQuery('');
    setCategory('all');
  };

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title={t('tools.title')}
        description={t('tools.description')}
        actions={
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={t('tools.search')}
            placeholder={t('tools.search')}
            autoComplete="off"
            className="h-9 w-full sm:w-64"
          />
        }
      />
      {favorites.hasAccount && !favorites.persistent ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t('tools.storageUnavailable')}
        </p>
      ) : null}
      <UnderlineTabs<Category>
        label={t('tools.categories')}
        active={category}
        onSelect={setCategory}
        items={categories.map((entry) => ({ id: entry, label: label(entry) }))}
        className="-mt-2"
      />
      {matches.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="font-medium">{t('tools.noResults')}</p>
          <p className="text-sm text-muted-foreground">{t('tools.noResultsHint')}</p>
          <Button type="button" variant="outline" size="sm" onClick={reset}>
            {t('tools.reset')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {favoriteMatches.length > 0 ? (
            <ToolGroup
              heading={t('tools.favorites')}
              tools={favoriteMatches}
              favorites={favorites}
            />
          ) : null}
          {others.length > 0 ? (
            <ToolGroup
              heading={favoriteMatches.length > 0 ? t('tools.all') : undefined}
              tools={others}
              favorites={favorites}
            />
          ) : null}
        </div>
      )}
    </section>
  );
}
