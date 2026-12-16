import { Wrench } from 'lucide-react';
import { CommandGroup, CommandItem } from '@homora/ui/command';
import { t } from '@/i18n/index';
import { toolPath, toolbox } from '@/features/workspace/toolbox/registry';

/** One palette row per tool, matched by its localized name and aliases. */
export function ToolboxCommands({
  run,
  onNavigate,
}: {
  run: (action: () => void) => void;
  onNavigate: (path: string) => void;
}) {
  if (toolbox.length === 0) return null;
  return (
    <CommandGroup heading={t('tools.palette')}>
      {toolbox.map((tool) => (
        <CommandItem
          key={tool.id}
          value={`${t(tool.titleKey)} ${t(tool.keywordsKey)} ${tool.slug}`}
          onSelect={() => run(() => onNavigate(toolPath(tool.slug)))}
        >
          <Wrench />
          {t(tool.titleKey)}
        </CommandItem>
      ))}
    </CommandGroup>
  );
}
