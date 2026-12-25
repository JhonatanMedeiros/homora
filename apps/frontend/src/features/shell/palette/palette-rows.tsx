import type { Service } from '@homora/shared';
import type { PaletteCommand } from './palette-commands';
import { PaletteCommandItem } from './palette-command-item';
import { PaletteServiceItem } from './palette-service-items';
import type { useCommandPalette, Props } from './use-command-palette';

export type RowContext = {
  props: Props;
  palette: ReturnType<typeof useCommandPalette>;
  showActions: (service: Service) => void;
};

export function ServiceRow({
  service,
  prefix,
  props,
  palette,
  showActions,
}: RowContext & { service: Service; prefix: 'service' | 'recent' }) {
  const status = props.statuses[service.id];
  const state = status?.status ?? 'unknown';
  return (
    <PaletteServiceItem
      service={service}
      prefix={prefix}
      state={state}
      latency={status?.latencyMs}
      blocked={props.blockedIds.has(service.id) && state !== 'available'}
      where={props.pageName?.(service)}
      onOpen={palette.openService}
      onGoToCard={palette.goToCard}
      onActions={showActions}
    />
  );
}

export function CommandRow({
  command,
  prefix = 'cmd',
  props,
  palette,
}: Omit<RowContext, 'showActions'> & { command: PaletteCommand; prefix?: 'cmd' | 'recent-cmd' }) {
  return (
    <PaletteCommandItem
      command={command}
      prefix={prefix}
      shortcutsEnabled={props.shortcutsEnabled ?? false}
      onSelect={palette.selectCommand}
    />
  );
}
