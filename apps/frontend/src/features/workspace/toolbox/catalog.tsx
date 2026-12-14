import { useState } from 'react';
import { Link } from 'react-router';
import { Star } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n';
import { filterCatalog } from './catalog-filter';
import { toolCategories, toolPath, toolbox, type ToolCategory, type ToolEntry } from './registry';
import { useFavorites } from './use-favorites';

const categories = ['all', ...toolCategories] as const;

function label(category: (typeof categories)[number]): string {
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
  const [category, setCategory] = useState<(typeof categories)[number]>('all');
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
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl leading-tight">{t('tools.title')}</h1>
        <p className="max-w-[65ch] text-base text-muted-foreground">{t('tools.description')}</p>
      </div>
      <p
        role="note"
        className="rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground"
      >
        {t('tools.localNotice')}
      </p>
      {favorites.hasAccount && !favorites.persistent ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t('tools.storageUnavailable')}
        </p>
      ) : null}
      <div className="flex flex-col gap-3">
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={t('tools.search')}
          placeholder={t('tools.search')}
          autoComplete="off"
        />
        <div role="toolbar" aria-label={t('tools.categories')} className="flex flex-wrap gap-2">
          {categories.map((entry) => (
            <Button
              key={entry}
              type="button"
              variant={category === entry ? 'default' : 'outline'}
              aria-pressed={category === entry}
              onClick={() => setCategory(entry)}
            >
              {label(entry)}
            </Button>
          ))}
        </div>
      </div>
      {matches.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="font-medium">{t('tools.noResults')}</p>
          <p className="text-sm text-muted-foreground">{t('tools.noResultsHint')}</p>
          <Button type="button" variant="outline" onClick={reset}>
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

function ToolGroup({
  heading,
  tools,
  favorites,
}: {
  heading?: string;
  tools: readonly (ToolEntry & { title: string; description: string })[];
  favorites: ReturnType<typeof useFavorites>;
}) {
  return (
    <div className="flex flex-col gap-3">
      {heading ? <h2 className="text-lg font-medium">{heading}</h2> : null}
      <ul className="grid list-none gap-3 p-0 sm:grid-cols-2">
        {tools.map((tool) => {
          const favorite = favorites.ids.includes(tool.id);
          return (
            <li key={tool.id} className="relative rounded-lg border bg-card">
              <Link
                to={toolPath(tool.slug)}
                className="flex flex-col gap-1 rounded-lg p-4 pr-14 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span className="font-medium">{tool.title}</span>
                <span className="text-sm text-muted-foreground">{tool.description}</span>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-2 right-2"
                aria-pressed={favorite}
                aria-label={t(favorite ? 'tools.favorite.remove' : 'tools.favorite.add', {
                  name: tool.title,
                })}
                onClick={() => favorites.toggle(tool.id)}
              >
                <Star aria-hidden="true" className={favorite ? 'fill-current' : undefined} />
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
