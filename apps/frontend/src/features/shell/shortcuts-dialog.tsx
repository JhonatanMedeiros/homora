import { useState } from 'react';
import { Search } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Input } from '@homora/ui/input';
import { Kbd } from '@homora/ui/kbd';
import { t } from '@/i18n';
import { SHORTCUT_GROUPS, SHORTCUTS } from './shortcuts';

/** Lists every keyboard shortcut grouped by context with live search. Opened with `?`. */
export function ShortcutsDialog({
  open,
  onOpenChange,
  singleKeysEnabled,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  singleKeysEnabled: boolean;
}) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();

  const sections = SHORTCUT_GROUPS.map((group) => ({
    group,
    items: SHORTCUTS.filter((shortcut) => {
      if (shortcut.group !== group) return false;
      if (!needle) return true;
      return (
        t(shortcut.label).toLowerCase().includes(needle) ||
        shortcut.keys.join(' ').toLowerCase().includes(needle)
      );
    }),
  })).filter((section) => section.items.length > 0);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery('');
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('shortcuts.title')}</DialogTitle>
          <DialogDescription>
            {singleKeysEnabled ? t('shortcuts.description') : t('shortcuts.descriptionOff')}
          </DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label={t('shortcuts.searchPlaceholder')}
            placeholder={t('shortcuts.searchPlaceholder')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="pl-9"
          />
        </div>
        {sections.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">{t('shortcuts.noMatch')}</p>
        ) : (
          <div className="flex flex-col gap-4">
            {sections.map(({ group, items }) => (
              <section key={group} aria-labelledby={`shortcuts-group-${group}`}>
                <h3
                  id={`shortcuts-group-${group}`}
                  className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase"
                >
                  {t(`shortcuts.group.${group}`)}
                </h3>
                <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
                  {items.map((shortcut) => {
                    const inactive =
                      !singleKeysEnabled && !shortcut.modifier && !shortcut.contextual;
                    const isChord = shortcut.keys.length === 2 && shortcut.keys[0] === 'g';
                    return (
                      <li
                        key={shortcut.label}
                        className="flex items-center justify-between gap-4 py-2 text-sm data-[inactive=true]:opacity-50"
                        data-inactive={inactive}
                      >
                        <span>{t(shortcut.label)}</span>
                        <span className="flex shrink-0 items-center gap-1">
                          {shortcut.keys.map((key, index) => (
                            <span key={key} className="flex items-center gap-1">
                              {index > 0 && isChord && (
                                <span className="text-xs text-muted-foreground">
                                  {t('shortcuts.then')}
                                </span>
                              )}
                              <Kbd>{key}</Kbd>
                            </span>
                          ))}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
