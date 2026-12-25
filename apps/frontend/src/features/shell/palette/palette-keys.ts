import type { KeyboardEvent, RefObject } from 'react';
import type { Service } from '@homora/shared';
import { commandOf, serviceOf } from './palette-rank';
import type { useCommandPalette } from './use-command-palette';

/** Modified Enter, and the keys that step into and out of a list. */
export function handlePaletteKey(
  event: KeyboardEvent,
  {
    inputRef,
    services,
    palette,
    showActions,
    goBack,
  }: {
    inputRef: RefObject<HTMLInputElement | null>;
    services: Service[];
    palette: ReturnType<typeof useCommandPalette>;
    showActions: (service: Service) => void;
    goBack: () => void;
  },
) {
  const { highlighted, page, search } = palette;
  const find = (id: string | undefined) => services.find((item) => item.id === Number(id));
  const input = event.target === inputRef.current ? inputRef.current : null;
  if (event.key === 'Enter' && (event.shiftKey || event.altKey)) {
    const extra = /^extra-(\d+)-(\d+)$/.exec(highlighted);
    const service = find(serviceOf(highlighted) ?? extra?.[1]);
    if (!service) return;
    // Stops cmdk from also running the item's default action (open the service).
    event.preventDefault();
    const link = extra && service.links?.find((item) => item.id === Number(extra[2]));
    if (event.altKey) palette.copy(link ? link.url : service.url);
    else palette.goToCard(service);
    return;
  }
  if (!input) return;
  if (page) {
    if (!search && (event.key === 'Backspace' || event.key === 'ArrowLeft')) {
      event.preventDefault();
      goBack();
    }
    return;
  }
  const forward =
    (event.key === 'Tab' && !event.shiftKey) ||
    (event.key === 'ArrowRight' && input.selectionStart === input.value.length);
  if (!forward) return;
  const service = find(serviceOf(highlighted));
  const command = palette.commands.find((item) => item.id === commandOf(highlighted));
  if (service) showActions(service);
  else if (command?.opens) palette.selectCommand(command);
  else return;
  event.preventDefault();
}
