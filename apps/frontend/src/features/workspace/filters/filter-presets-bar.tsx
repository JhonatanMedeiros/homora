import { useState, type FormEvent } from 'react';
import { Bookmark, BookmarkPlus, X } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Input } from '@homora/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@homora/ui/popover';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import type { StatusFilter } from './status-filter-model';
import { useFilterPresets, type FilterPreset } from './use-filter-presets';

type ActiveFilters = {
  statusFilter: StatusFilter;
  category: string | null;
  tag: string | null;
  favoritesOnly: boolean;
};

function matchesPreset(preset: FilterPreset, active: ActiveFilters) {
  return (
    preset.statusFilter === active.statusFilter &&
    preset.category === active.category &&
    preset.tag === active.tag &&
    preset.favoritesOnly === active.favoritesOnly
  );
}

/** Saved filter view chips + Save view popover beside the Services filter bar. */
export function FilterPresetsBar({
  active,
  onApply,
}: {
  active: ActiveFilters;
  onApply: (filters: ActiveFilters) => void;
}) {
  const { presets, savePreset, removePreset } = useFilterPresets();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');

  const hasFilters =
    active.statusFilter !== 'all' ||
    active.category !== null ||
    active.tag !== null ||
    active.favoritesOnly;

  if (!hasFilters && presets.length === 0) return null;

  function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    savePreset(name, active);
    setName('');
    setOpen(false);
  }

  return (
    <div
      aria-label={t('presets.label')}
      data-homora="filter-presets"
      className="flex flex-wrap items-center gap-1.5"
    >
      {presets.map((preset) => {
        const selected = matchesPreset(preset, active);
        return (
          <span
            key={preset.id}
            className={cn(
              'inline-flex items-center rounded-full border text-xs',
              selected
                ? 'border-primary/50 bg-primary/10 text-foreground'
                : 'border-border bg-card text-muted-foreground',
            )}
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={selected}
              onClick={() =>
                onApply({
                  statusFilter: preset.statusFilter,
                  category: preset.category,
                  tag: preset.tag,
                  favoritesOnly: preset.favoritesOnly,
                })
              }
              className="h-7 gap-1 rounded-l-full rounded-r-none px-2.5 text-xs font-normal"
            >
              <Bookmark className="size-3 shrink-0" aria-hidden="true" />
              <span className="max-w-32 truncate">{preset.name}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t('presets.remove', { name: preset.name })}
              onClick={() => removePreset(preset.id)}
              className="size-7 rounded-l-none rounded-r-full text-muted-foreground hover:text-foreground"
            >
              <X className="size-3" aria-hidden="true" />
            </Button>
          </span>
        );
      })}
      {hasFilters && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
              <BookmarkPlus className="size-3.5" aria-hidden="true" />
              {t('presets.save')}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-64 p-3">
            <form onSubmit={handleSave} className="flex flex-col gap-2">
              <label htmlFor="preset-name" className="text-xs font-medium">
                {t('presets.name')}
              </label>
              <Input
                id="preset-name"
                value={name}
                maxLength={32}
                autoFocus
                placeholder={t('presets.namePlaceholder')}
                onChange={(event) => setName(event.target.value)}
              />
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={!name.trim()}>
                  {t('presets.saveAction')}
                </Button>
              </div>
            </form>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
