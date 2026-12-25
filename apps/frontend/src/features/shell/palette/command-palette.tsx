import { useEffect, useRef } from 'react';
import type { Service } from '@homora/shared';
import { CommandDialog, CommandEmpty, CommandInput, CommandList } from '@homora/ui/command';
import { t } from '@/i18n/index';
import { PaletteBody } from './palette-body';
import { PaletteHeader, PaletteHints } from './palette-chrome';
import { handlePaletteKey } from './palette-keys';
import { emptyMessage, paletteFilter } from './palette-rank';
import { useCommandPalette, type Props } from './use-command-palette';
import { usePaletteFocus } from './use-palette-focus';

/** Ctrl/Cmd K or the header button: find anything, act on a service, run a command. */
export function CommandPalette(props: Props) {
  const { open, services } = props;
  const palette = useCommandPalette(props);
  const { page, parsed, search, reset } = palette;
  const inputRef = useRef<HTMLInputElement>(null);
  const restoreFocus = usePaletteFocus(open, palette.chosenRef);
  // Ctrl K closes without going through the dialog, so what was typed is dropped here too.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current && !open) reset();
    wasOpen.current = open;
  });
  const focusInput = () => inputRef.current?.focus();
  const showActions = (service: Service) => {
    palette.enter({ kind: 'service', id: service.id });
    focusInput();
  };
  const goBack = () => {
    palette.back();
    focusInput();
  };
  const filterBy = (prefix: string) => {
    palette.setSearch(prefix);
    focusInput();
  };

  const row = { props, palette, showActions };

  return (
    <CommandDialog
      open={open}
      onOpenChange={palette.changeOpen}
      onCloseAutoFocus={restoreFocus}
      onEscapeKeyDown={(event) => {
        if (!page) return;
        event.preventDefault();
        goBack();
      }}
      title={t('palette.title')}
      description={t('palette.placeholder')}
      showCloseButton={false}
      className="max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0 sm:max-w-2xl"
      commandProps={{
        value: palette.highlighted,
        onValueChange: palette.setHighlighted,
        filter: paletteFilter(palette.sort),
        onKeyDown: (event) =>
          handlePaletteKey(event, { inputRef, services, palette, showActions, goBack }),
      }}
    >
      <CommandInput
        ref={inputRef}
        placeholder={page ? t('palette.stepPlaceholder') : t('palette.placeholder')}
        value={search}
        onValueChange={palette.setSearch}
      />
      <PaletteHeader
        {...row}
        onBack={goBack}
        onFilter={filterBy}
        onPickGroup={() => {
          palette.enter({ kind: 'list', list: 'group' });
          focusInput();
        }}
      />
      <CommandList className="max-h-[min(60dvh,30rem)] max-sm:max-h-none max-sm:min-h-0 max-sm:flex-1">
        {palette.listed && (
          <>
            {!palette.entities.failed && (
              <CommandEmpty>{t(emptyMessage(parsed, palette.entities.searching))}</CommandEmpty>
            )}
            <PaletteBody
              {...row}
              onPickGroup={(prefix) => {
                palette.back();
                filterBy(prefix);
              }}
            />
          </>
        )}
      </CommandList>
      {palette.entities.failed && (
        <p role="status" className="border-t px-3 py-2 text-xs text-muted-foreground">
          {t('palette.searchFailed')}
        </p>
      )}
      <PaletteHints />
    </CommandDialog>
  );
}
