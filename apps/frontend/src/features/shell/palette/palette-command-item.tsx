import { ChevronRight } from 'lucide-react';
import { CommandItem, CommandShortcut } from '@homora/ui/command';
import { cn } from '@homora/ui/lib/utils';
import { NavShortcutHint } from '../nav-shortcut-hint';
import { t } from '@/i18n/index';
import type { PaletteCommand } from './palette-commands';

export function PaletteCommandItem({
  command,
  prefix = 'cmd',
  shortcutsEnabled,
  onSelect,
}: {
  command: PaletteCommand;
  /** `recent` keeps the value unique when the command is listed twice. */
  prefix?: 'cmd' | 'recent-cmd';
  shortcutsEnabled: boolean;
  onSelect: (command: PaletteCommand) => void;
}) {
  return (
    <CommandItem
      value={`${prefix}-${command.id}`}
      keywords={[command.label, command.synonyms ?? '']}
      onSelect={() => onSelect(command)}
    >
      <command.icon className={cn(command.alert && 'text-destructive')} />
      <span className="min-w-0 flex-1 truncate">{command.label}</span>
      {shortcutsEnabled && command.nav && command.nav !== 'map' && (
        <NavShortcutHint id={command.nav} />
      )}
      {command.current && <CommandShortcut>{t('palette.current')}</CommandShortcut>}
      {command.opens && <ChevronRight aria-hidden="true" />}
    </CommandItem>
  );
}
