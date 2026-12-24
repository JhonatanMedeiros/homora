import { CommandGroup, CommandItem } from '@homora/ui/command';
import { t } from '@/i18n/index';
import type { EntityGroup } from './use-entity-results';

export function PaletteEntityGroups({
  groups,
  onSelect,
}: {
  groups: EntityGroup[];
  onSelect: (path: string) => void;
}) {
  return groups.map((group) => (
    <CommandGroup key={group.heading} heading={t(group.heading)}>
      {group.results.map((result) => (
        <CommandItem
          key={result.id}
          value={`ent-${result.id}`}
          keywords={[`${result.title} ${result.detail}`]}
          onSelect={() => onSelect(result.path)}
        >
          <group.icon />
          <span className="min-w-0 flex-1">
            <span className="block truncate">{result.title}</span>
            {result.detail && (
              <span className="block truncate text-xs text-muted-foreground">{result.detail}</span>
            )}
          </span>
        </CommandItem>
      ))}
    </CommandGroup>
  ));
}
