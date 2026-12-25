import { ExternalLink, Search, Sparkles } from 'lucide-react';
import { CommandGroup, CommandItem } from '@homora/ui/command';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { t } from '@/i18n/index';

export type WebDestination = { id: string; label: string; url: string };

const openOutside = (url: string) => window.open(url, '_blank', 'noopener,noreferrer');

/** Taking the typed text to a search engine or an assistant: an action on the query, not a match. */
export function PaletteWebItems({
  search,
  engine,
  text,
  aiDestinations,
  aiText,
  run,
}: {
  search: string | null;
  engine: string;
  text: string;
  aiDestinations: WebDestination[];
  aiText: string;
  run: (action: () => void) => void;
}) {
  if (isPlaygroundMode()) return null;
  return (
    <>
      {search && (
        <CommandGroup forceMount heading={t('settings.ui.webSearch')}>
          <CommandItem
            forceMount
            value="web-search"
            onSelect={() => run(() => openOutside(search))}
          >
            <Search />
            <span className="min-w-0 flex-1 truncate">
              {t('palette.webSearchWith', { engine, text })}
            </span>
            <ExternalLink aria-hidden="true" />
          </CommandItem>
        </CommandGroup>
      )}
      {aiDestinations.length > 0 && (
        <CommandGroup forceMount heading={t('palette.askAi')}>
          {aiDestinations.map((item) => (
            <CommandItem
              key={item.id}
              forceMount
              value={`ai-${item.id}`}
              onSelect={() => run(() => openOutside(item.url))}
            >
              <Sparkles />
              <span className="min-w-0 flex-1 truncate">
                {t('palette.askAiWith', { engine: item.label, text: aiText })}
              </span>
              <ExternalLink aria-hidden="true" />
            </CommandItem>
          ))}
        </CommandGroup>
      )}
    </>
  );
}
