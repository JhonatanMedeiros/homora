import { useState, type ReactNode } from 'react';
import { Check, ChevronDown, ListFilter, X } from 'lucide-react';
import { Button } from '@homora/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@homora/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@homora/ui/popover';
import { cn } from '@homora/ui/lib/utils';

export type FilterDot = 'ok' | 'down' | 'warning' | 'info' | 'muted';

export type FilterMenuOption = {
  value: string;
  label: string;
  selected: boolean;
  count?: number;
  dot?: FilterDot;
};

export type FilterMenuGroup = {
  id: string;
  label: string;
  options: FilterMenuOption[];
};

export type FilterMenuChip = {
  id: string;
  groupLabel: string;
  label: string;
  onRemove: () => void;
};

const DOT_CLASS: Record<FilterDot, string> = {
  ok: 'bg-success',
  down: 'bg-destructive',
  warning: 'bg-warning',
  info: 'bg-info',
  muted: 'bg-muted-foreground/60',
};

type Props = {
  groups: FilterMenuGroup[];
  chips: FilterMenuChip[];
  onToggle: (groupId: string, value: string) => void;
  onClearAll: () => void;
  triggerLabel: string;
  searchPlaceholder: string;
  emptyLabel: string;
  clearAllLabel: string;
  removeLabel: (label: string) => string;
  /** Optional compact controls placed inline after the trigger and chips. */
  trailing?: ReactNode;
  className?: string;
};

/**
 * Grouped filter popover with live search, collapsible groups, removable active chips and full
 * keyboard navigation. Shared across browse and history screens.
 */
export function FilterMenu({
  groups,
  chips,
  onToggle,
  onClearAll,
  triggerLabel,
  searchPlaceholder,
  emptyLabel,
  clearAllLabel,
  removeLabel,
  trailing,
  className,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const visibleGroups = groups.filter((group) => group.options.length > 0);
  const searching = query.trim().length > 0;
  const toggleGroup = (id: string) =>
    setCollapsed((previous) => ({ ...previous, [id]: !previous[id] }));

  return (
    <div data-homora="filter-menu" className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {visibleGroups.length > 0 && (
        <Popover
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) setQuery('');
          }}
        >
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 px-2.5 text-xs font-medium pointer-coarse:min-h-11"
            >
              <ListFilter className="size-3.5" aria-hidden="true" />
              <span>{triggerLabel}</span>
              {chips.length > 0 && (
                <span className="rounded-full bg-primary/15 px-1.5 font-mono text-[11px] font-semibold text-accent-text tabular-nums">
                  {chips.length}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72 p-0 shadow-none">
            <Command>
              <CommandInput
                value={query}
                onValueChange={setQuery}
                placeholder={searchPlaceholder}
              />
              <CommandList className="max-h-72">
                <CommandEmpty>{emptyLabel}</CommandEmpty>
                {visibleGroups.map((group) => {
                  const closed = !searching && Boolean(collapsed[group.id]);
                  return (
                    <div key={group.id} className="px-1 pt-1">
                      <Button
                        variant="ghost"
                        size="xs"
                        type="button"
                        onClick={() => toggleGroup(group.id)}
                        aria-expanded={!closed}
                        className="flex h-auto w-full cursor-pointer items-center justify-start gap-1 rounded px-2 py-1 text-left text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <ChevronDown
                          className={cn(
                            'size-3.5 shrink-0 transition-transform duration-150',
                            closed && '-rotate-90',
                          )}
                          aria-hidden="true"
                        />
                        <span>{group.label}</span>
                      </Button>
                      {!closed && (
                        <CommandGroup className="p-0">
                          {group.options.map((option) => (
                            <CommandItem
                              key={`${group.id}:${option.value}`}
                              value={`${group.label} ${option.label}`}
                              onSelect={() => onToggle(group.id, option.value)}
                              className="flex items-center gap-2 pointer-coarse:min-h-11"
                            >
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'grid size-4 shrink-0 place-items-center rounded border',
                                  option.selected
                                    ? 'border-primary bg-primary text-primary-foreground'
                                    : 'border-input bg-transparent',
                                )}
                              >
                                {option.selected && <Check className="size-3" />}
                              </span>
                              {option.dot && (
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'size-2 shrink-0 rounded-full',
                                    DOT_CLASS[option.dot],
                                  )}
                                />
                              )}
                              <span className="min-w-0 flex-1 truncate">{option.label}</span>
                              {option.count !== undefined && (
                                <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                                  {option.count}
                                </span>
                              )}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      )}
                    </div>
                  );
                })}
              </CommandList>
              {chips.length > 0 && (
                <div className="border-t border-border p-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      onClearAll();
                      setOpen(false);
                    }}
                    className="h-8 w-full justify-center text-xs text-muted-foreground hover:text-foreground pointer-coarse:min-h-11"
                  >
                    {clearAllLabel}
                  </Button>
                </div>
              )}
            </Command>
          </PopoverContent>
        </Popover>
      )}
      {chips.map((chip) => (
        <span
          key={chip.id}
          className="motion-chip inline-flex min-h-8 items-center gap-1 rounded-md border border-primary/40 bg-primary/10 pl-2 pr-1 text-xs text-foreground pointer-coarse:min-h-11"
        >
          <span className="text-muted-foreground">{chip.groupLabel}:</span>
          <span className="font-medium">{chip.label}</span>
          <Button
            variant="ghost"
            size="xs"
            type="button"
            onClick={chip.onRemove}
            aria-label={removeLabel(`${chip.groupLabel}: ${chip.label}`)}
            className="grid size-6 p-0 cursor-pointer place-items-center rounded text-muted-foreground outline-none transition-colors hover:bg-primary/15 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
          >
            <X className="size-3.5" aria-hidden="true" />
          </Button>
        </span>
      ))}
      {chips.length > 1 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onClearAll}
          className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground pointer-coarse:min-h-11"
        >
          {clearAllLabel}
        </Button>
      )}
      {trailing}
    </div>
  );
}
