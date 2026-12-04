import { Check, ChevronsUpDown, Pencil, Plus } from 'lucide-react';
import { LINK_TYPE_NAME_MAX, LINK_TYPES_MAX } from '@homora/shared';
import { Button } from '@homora/ui/button';
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@homora/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@homora/ui/popover';
import { t } from '@/i18n';

import { TypeChip } from './type-chip';
import { useLinkTypePicker, Props } from './use-link-type-picker';

import { LinkTypeEditor } from './link-type-editor';
export function LinkTypePicker(props: Props) {
  const panel = useLinkTypePicker(props);
  const {
    index,
    value,
    api,
    onChange,
    open,
    setOpen,
    query,
    setQuery,
    editing,
    setEditing,
    error,
    setError,
    busy,
    current,
    atLimit,
    reset,
    nextColor,
    create,
    text,
    suggestions,
    exists,
  } = panel;
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          role="combobox"
          aria-expanded={open}
          aria-label={t('linkType.label', { n: index + 1 })}
          className="w-full justify-between gap-2 px-2.5 font-normal"
        >
          {current ? (
            <TypeChip name={current.name} color={current.color} />
          ) : (
            <span className="text-muted-foreground">{t('linkType.none')}</span>
          )}
          <ChevronsUpDown aria-hidden="true" className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 max-w-[90vw] p-0">
        {editing ? (
          <LinkTypeEditor panel={panel} editing={editing} />
        ) : (
          <Command>
            <CommandInput
              placeholder={t('linkType.search')}
              value={query}
              onValueChange={(next) => {
                setQuery(next);
                setError('');
              }}
              maxLength={LINK_TYPE_NAME_MAX}
            />
            <CommandList>
              <CommandGroup>
                <CommandItem
                  value={t('linkType.none')}
                  onSelect={() => {
                    onChange(null);
                    setOpen(false);
                    reset();
                  }}
                >
                  <span className="flex-1 text-muted-foreground">{t('linkType.none')}</span>
                  {value === null && <Check aria-hidden="true" />}
                </CommandItem>
              </CommandGroup>
              {api.types.length > 0 && (
                <>
                  <CommandSeparator />
                  <CommandGroup heading={t('linkType.types')}>
                    {api.types.map((type) => (
                      <CommandItem
                        key={type.id}
                        value={type.name}
                        onSelect={() => {
                          onChange(type.id);
                          setOpen(false);
                          reset();
                        }}
                      >
                        <TypeChip name={type.name} color={type.color} />
                        {value === type.id && <Check aria-hidden="true" className="ml-1" />}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="ml-auto size-7 pointer-coarse:size-9"
                          aria-label={t('linkType.edit', { name: type.name })}
                          onClick={(event) => {
                            event.stopPropagation();
                            setError('');
                            setEditing({
                              id: type.id,
                              name: type.name,
                              color: type.color,
                              confirming: false,
                              fresh: false,
                            });
                          }}
                        >
                          <Pencil />
                        </Button>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}
              {suggestions.length > 0 && !atLimit && (
                <>
                  <CommandSeparator />
                  <CommandGroup heading={t('linkType.suggestions')}>
                    {suggestions.map((item) => (
                      <CommandItem
                        key={item.key}
                        value={item.name}
                        disabled={busy}
                        onSelect={() => void create(item.name, item.color, false)}
                      >
                        <Plus aria-hidden="true" className="text-muted-foreground" />
                        <TypeChip name={item.name} color={item.color} />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}
              {text && !exists && (
                <>
                  <CommandSeparator />
                  <CommandGroup forceMount>
                    {atLimit ? (
                      <p className="px-2 py-1.5 text-sm text-muted-foreground">
                        {t('linkType.limit', { max: LINK_TYPES_MAX })}
                      </p>
                    ) : (
                      <CommandItem
                        forceMount
                        value={`create ${text}`}
                        disabled={busy}
                        onSelect={() => void create(text, nextColor(), true)}
                        className="text-accent-text"
                      >
                        <Plus aria-hidden="true" />
                        {t('linkType.create', { name: text })}
                      </CommandItem>
                    )}
                  </CommandGroup>
                </>
              )}
            </CommandList>
            {error && (
              <p role="alert" className="border-t px-3 py-2 text-xs text-destructive">
                {error}
              </p>
            )}
          </Command>
        )}
      </PopoverContent>
    </Popover>
  );
}
