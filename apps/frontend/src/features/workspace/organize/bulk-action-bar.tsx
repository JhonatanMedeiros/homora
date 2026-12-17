import { useState, type FormEvent } from 'react';
import { CalendarClock, FolderInput, LoaderCircle, Tag, X } from 'lucide-react';
import type { Service } from '@homora/shared';
import { normalizeTag } from '@homora/shared';
import { Button } from '@homora/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@homora/ui/command';
import { Input } from '@homora/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@homora/ui/popover';
import { t } from '@/i18n/index';

type Props = {
  selected: Service[];
  totalCount: number;
  categories: string[];
  busy: boolean;
  onSelectAll: () => void;
  onClear: () => void;
  onMoveToGroup: (group: string) => void;
  onAddTag: (tag: string) => void;
  onScheduleMaintenance: () => void;
};

/** Floating bottom toolbar in Organize mode for bulk group move, tagging and 1 h maintenance. */
export function BulkActionBar({
  selected,
  totalCount,
  categories,
  busy,
  onSelectAll,
  onClear,
  onMoveToGroup,
  onAddTag,
  onScheduleMaintenance,
}: Props) {
  const [groupOpen, setGroupOpen] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);
  const [tagDraft, setTagDraft] = useState('');

  if (selected.length === 0) return null;

  const countLabel =
    selected.length === 1
      ? t('bulk.selected.one')
      : t('bulk.selected.other', { count: selected.length });

  function handleTagSubmit(event: FormEvent) {
    event.preventDefault();
    const tag = normalizeTag(tagDraft);
    if (!tag) return;
    onAddTag(tag);
    setTagDraft('');
    setTagOpen(false);
  }

  return (
    <div
      role="region"
      aria-label={t('bulk.region')}
      data-homora="bulk-action-bar"
      className="motion-bar-rise fixed inset-x-3 bottom-16 z-40 mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-3.5 py-2.5 md:bottom-5"
    >
      <div className="flex items-center gap-2">
        {busy && <LoaderCircle className="size-4 animate-spin text-muted-foreground" />}
        <span className="font-mono text-xs font-medium tabular-nums">{countLabel}</span>
        {selected.length < totalCount && (
          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onSelectAll}>
            {t('bulk.selectAll')}
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {categories.length > 0 && (
          <Popover open={groupOpen} onOpenChange={setGroupOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" size="sm" disabled={busy}>
                <FolderInput className="size-3.5" aria-hidden="true" />
                {t('bulk.moveTo')}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-56 p-0">
              <Command>
                {categories.length >= 8 && (
                  <CommandInput
                    placeholder={t('common.searchOptions')}
                    aria-label={t('common.searchOptions')}
                  />
                )}
                <CommandList className="max-h-56">
                  <CommandEmpty>{t('common.noOptions')}</CommandEmpty>
                  <CommandGroup>
                    {categories.map((group) => (
                      <CommandItem
                        key={group}
                        value={group}
                        className="pointer-coarse:min-h-11"
                        onSelect={() => {
                          setGroupOpen(false);
                          onMoveToGroup(group);
                        }}
                      >
                        <span className="truncate">{group}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        )}
        <Popover open={tagOpen} onOpenChange={setTagOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="sm" disabled={busy}>
              <Tag className="size-3.5" aria-hidden="true" />
              {t('bulk.addTag')}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-60 p-3">
            <form onSubmit={handleTagSubmit} className="flex flex-col gap-2">
              <Input
                value={tagDraft}
                autoFocus
                maxLength={32}
                aria-label={t('bulk.addTag')}
                placeholder={t('bulk.tagPlaceholder')}
                onChange={(event) => setTagDraft(event.target.value)}
              />
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={!normalizeTag(tagDraft)}>
                  {t('bulk.applyTag')}
                </Button>
              </div>
            </form>
          </PopoverContent>
        </Popover>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={onScheduleMaintenance}
        >
          <CalendarClock className="size-3.5" aria-hidden="true" />
          {t('bulk.maintenance1h')}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={busy}
          aria-label={t('bulk.clear')}
          onClick={onClear}
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
