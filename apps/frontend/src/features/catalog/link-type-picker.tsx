import { Check, ChevronsUpDown, Pencil, Plus } from 'lucide-react';
import { LINK_COLORS, LINK_TYPE_NAME_MAX, LINK_TYPES_MAX } from '@homora/shared';
import { Button } from '@homora/ui/button';
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@homora/ui/command';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@homora/ui/popover';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { LINK_COLOR_DOT } from '@/lib/service-links';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

import { COLOR_KEY, TypeChip } from './type-chip';
import { useLinkTypePicker, Props } from './use-link-type-picker';

export function LinkTypePicker(props: Props) {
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
    save,
    remove,
    text,
    suggestions,
    exists,
    editingType,
  } = useLinkTypePicker(props);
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
          <div className="flex flex-col gap-3 p-3">
            <h4 className="text-sm font-semibold">
              {editing.fresh ? t('linkType.newTitle') : t('linkType.editTitle')}
            </h4>
            <Field>
              <FieldLabel htmlFor="link-type-name">{t('linkType.name')}</FieldLabel>
              <Input
                id="link-type-name"
                autoFocus
                maxLength={LINK_TYPE_NAME_MAX}
                value={editing.name}
                aria-invalid={error ? true : undefined}
                onChange={(event) => setEditing({ ...editing, name: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  event.preventDefault();
                  void save();
                }}
              />
            </Field>
            <Field>
              <FieldLabel id="link-type-color">{t('linkType.color')}</FieldLabel>
              <ToggleGroup
                type="single"
                aria-labelledby="link-type-color"
                value={editing.color}
                onValueChange={(next) => {
                  const color = LINK_COLORS.find((item) => item === next);
                  if (color) setEditing({ ...editing, color });
                }}
                className="flex-wrap justify-start gap-1.5"
              >
                {LINK_COLORS.map((color) => (
                  <ToggleGroupItem
                    key={color}
                    value={color}
                    aria-label={t(COLOR_KEY[color])}
                    title={t(COLOR_KEY[color])}
                    className="size-8 rounded-full border-2 border-transparent p-0 data-[state=on]:border-foreground data-[state=on]:bg-transparent"
                  >
                    <span className={cn('size-5 rounded-full', LINK_COLOR_DOT[color])} />
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </Field>
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              {t('linkType.preview')}
              <TypeChip name={editing.name.trim() || '…'} color={editing.color} />
            </p>
            {editing.confirming && (
              <p className="rounded-md bg-warning/15 p-2 text-xs text-warning">
                {editingType && editingType.uses > 0
                  ? t('linkType.usedBy', { count: editingType.uses })
                  : t('linkType.unused')}
              </p>
            )}
            {error && (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {editing.confirming ? (
                <>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={busy}
                    onClick={() => void remove()}
                  >
                    {t('linkType.deleteConfirm')}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditing({ ...editing, confirming: false })}
                  >
                    {t('linkType.cancel')}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setEditing({ ...editing, confirming: true })}
                  >
                    {t('linkType.delete')}
                  </Button>
                  <span className="flex gap-1.5">
                    <Button type="button" variant="ghost" size="sm" onClick={reset}>
                      {t('linkType.back')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy || !editing.name.trim()}
                      onClick={() => void save()}
                    >
                      {t('linkType.done')}
                    </Button>
                  </span>
                </>
              )}
            </div>
          </div>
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
