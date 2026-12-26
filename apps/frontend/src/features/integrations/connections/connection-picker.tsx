import { useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Input } from '@homora/ui/input';
import { ScrollArea } from '@homora/ui/scroll-area';
import { ConnectionPickerCard } from './connection-picker-card';
import { labels, type Kind } from './connection-model';
import { t, tOr } from '@/i18n/index';
import { integrationDefinitions } from '@homora/integrations';

type Props = {
  /** Connections already registered, by type. */
  counts: Partial<Record<Kind, number>>;
  onPick: (type: Kind) => void;
};

type Category = 'all' | 'infrastructure' | 'containers' | 'network' | 'monitoring' | 'media';

const CATEGORIES: readonly Category[] = [
  'all',
  'infrastructure',
  'containers',
  'network',
  'monitoring',
  'media',
];

const CATEGORY_OF: Partial<Record<Kind, Exclude<Category, 'all'>>> = {
  proxmox: 'infrastructure',
  beszel: 'infrastructure',
  portainer: 'containers',
  coolify: 'containers',
  'adguard-home': 'network',
  'pi-hole': 'network',
  omada: 'network',
  tailscale: 'network',
  netbird: 'network',
  cloudflare: 'network',
  'uptime-kuma': 'monitoring',
  healthchecks: 'monitoring',
  'speedtest-tracker': 'monitoring',
  'home-assistant': 'media',
  jellyfin: 'media',
  frigate: 'monitoring',
};

const fold = (value: string) =>
  value
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase();

/**
 * App-directory integration picker: searchable by name or capabilities, filterable by category
 * pills, with clear connected vs available indicators on each card.
 */
export function ConnectionPicker({ counts, onPick }: Props) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('all');
  const entries = integrationDefinitions
    .map(({ type, capabilities }) => ({
      type,
      category: CATEGORY_OF[type] ?? 'infrastructure',
      name: labels[type] ?? type,
      description: capabilities
        .map((capability) => tOr(`catalog.${capability}`, capability))
        .join(', '),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const needle = fold(query.trim());
  const matches = entries.filter((entry) => {
    if (!needle && category !== 'all' && entry.category !== category) return false;
    if (!needle) return true;
    return fold(`${entry.name} ${entry.description}`).includes(needle);
  });

  return (
    <section aria-label={t('connections.pickTitle')} className="flex flex-col gap-3">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          autoFocus
          aria-label={t('connections.pickSearch')}
          placeholder={t('connections.pickSearch')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            // Enter picks the only match, so keyboard users can type a name and go on.
            if (event.key === 'Enter' && matches.length === 1) {
              event.preventDefault();
              onPick(matches[0]!.type);
            }
          }}
          className="pl-9"
        />
      </div>
      <nav
        aria-label={t('connections.categoryLabel')}
        className="flex flex-wrap items-center gap-1.5"
      >
        {CATEGORIES.map((item) => {
          const count =
            item === 'all'
              ? entries.length
              : entries.filter((entry) => entry.category === item).length;
          if (count === 0) return null;
          const active = !needle && category === item;
          return (
            <Button
              key={item}
              type="button"
              size="sm"
              variant={active ? 'secondary' : 'ghost'}
              aria-pressed={active}
              onClick={() => {
                if (needle) setQuery('');
                setCategory(item);
              }}
              className={`h-7 gap-1.5 rounded-full border px-2.5 text-xs font-normal ${
                active ? 'border-border font-medium' : 'border-transparent text-muted-foreground'
              }`}
            >
              <span>{t(`connections.category.${item}`)}</span>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {count}
              </span>
            </Button>
          );
        })}
      </nav>
      <p role="status" className="text-xs text-muted-foreground">
        {needle
          ? t('connections.pickResults', { count: matches.length, total: entries.length })
          : ''}
      </p>
      {matches.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          {t('connections.pickEmpty', { query: query.trim() })}
        </p>
      ) : (
        <ScrollArea className="max-h-[46svh] pr-3">
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {matches.map(({ type, name, description }) => (
              <ConnectionPickerCard
                key={type}
                type={type}
                name={name}
                description={description}
                count={counts[type] ?? 0}
                onPick={onPick}
              />
            ))}
          </ul>
        </ScrollArea>
      )}
    </section>
  );
}
