import { Fragment } from 'react';
import { CommandGroup } from '@homora/ui/command';
import { t, type MessageKey } from '@/i18n/index';
import type { CommandSection } from './palette-commands';
import { PaletteEntityGroups } from './palette-entities';
import { CommandRow, ServiceRow, type RowContext } from './palette-rows';
import { PaletteLinkItems } from './palette-service-items';
import { PaletteWebItems } from './palette-web-items';

const SECTIONS: [CommandSection, MessageKey][] = [
  ['navigate', 'palette.navigate'],
  ['tools', 'tools.palette'],
  ['actions', 'palette.actions'],
  ['settings', 'nav.settings'],
  ['options', 'palette.options'],
];

/** Everything the palette lists before stepping into a service or a list of choices. */
export function PaletteRoot({ props, palette, showActions }: RowContext) {
  const { parsed, run } = palette;
  const row = { props, palette, showActions };
  return (
    <>
      {palette.recentItems.length > 0 && (
        <CommandGroup heading={t('palette.recent')}>
          {palette.recentItems.map((item) =>
            'section' in item ? (
              <CommandRow key={`cmd-${item.id}`} command={item} prefix="recent-cmd" {...row} />
            ) : (
              <ServiceRow key={item.id} service={item} prefix="recent" {...row} />
            ),
          )}
        </CommandGroup>
      )}
      {palette.visible.length > 0 && (
        <CommandGroup heading={t('palette.services')}>
          {palette.visible.map((service) => (
            <Fragment key={service.id}>
              <ServiceRow service={service} prefix="service" {...row} />
              <PaletteLinkItems
                service={service}
                searching={Boolean(parsed.text)}
                onOpen={palette.openLink}
              />
            </Fragment>
          ))}
        </CommandGroup>
      )}
      {palette.showCommands &&
        SECTIONS.map(([section, heading]) => {
          const items = palette.commands.filter(
            (command) => command.section === section && (palette.searching || command.listed),
          );
          return (
            items.length > 0 && (
              <CommandGroup key={section} heading={t(heading)}>
                {items.map((command) => (
                  <CommandRow key={command.id} command={command} {...row} />
                ))}
              </CommandGroup>
            )
          );
        })}
      <PaletteEntityGroups
        groups={palette.entities.groups}
        onSelect={(path) => run(() => props.onNavigate(path))}
      />
      <PaletteWebItems
        search={palette.searchUrl}
        engine={palette.searchEngine}
        text={palette.searchText}
        aiDestinations={palette.aiDestinations}
        aiText={parsed.text}
        run={run}
      />
    </>
  );
}
