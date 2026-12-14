import { Palette } from 'lucide-react';
import { CommandItem } from '@homora/ui/command';
import { t } from '@/i18n';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { openThemeStudio } from './studio-store';

/** The palette's way into the Theme Studio; the Playground has no server to save a look. */
export function StudioCommand({ run }: { run: (action: () => void) => void }) {
  if (isPlaygroundMode()) return null;
  return (
    <CommandItem onSelect={() => run(openThemeStudio)}>
      <Palette />
      {t('studio.open')}
    </CommandItem>
  );
}
