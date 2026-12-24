import { Folder } from 'lucide-react';
import { CommandGroup, CommandItem } from '@homora/ui/command';
import { t } from '@/i18n/index';
import { CommandRow, type RowContext } from './palette-rows';
import { PaletteServiceActions } from './palette-service-actions';

/** The list inside a step: the actions of one service, the groups, or a set of choices. */
export function PaletteStep({
  onPickGroup,
  ...row
}: RowContext & { onPickGroup: (prefix: string) => void }) {
  const { props, palette } = row;
  const { page } = palette;
  if (!page) return null;
  if (page.kind === 'service') {
    const service = props.services.find((item) => item.id === page.id);
    return (
      service && (
        <PaletteServiceActions
          service={service}
          down={
            props.statuses[service.id]?.status === 'unavailable' &&
            !props.blockedIds.has(service.id)
          }
          run={palette.run}
          onNavigate={props.onNavigate}
          onGoToCard={props.onGoToCard}
          onPin={props.onPin}
        />
      )
    );
  }
  if (page.list === 'group')
    return (
      <CommandGroup heading={t('palette.filterGroup')}>
        {[...new Set(props.services.map((service) => service.category))].map((group) => (
          <CommandItem
            key={group}
            value={`group-${group}`}
            keywords={[group]}
            onSelect={() => onPickGroup(`${t('palette.groupPrefix')}:"${group}" `)}
          >
            <Folder />
            {group}
          </CommandItem>
        ))}
      </CommandGroup>
    );
  return (
    <CommandGroup heading={t('palette.options')}>
      {palette.commands
        .filter((command) => command.list === page.list)
        .map((command) => (
          <CommandRow key={command.id} command={command} {...row} />
        ))}
    </CommandGroup>
  );
}
