import type { DeviceServiceStatus } from '@homora/device-contract';
import type { ShortcutTarget } from '../../data/shortcut-choices.ts';

type Service = Pick<DeviceServiceStatus, 'id' | 'name'>;

/** A destination as the native side reads it. */
export type ShortcutItem =
  | { kind: 'favorites' | 'incidents' }
  | { kind: 'service'; id: number; name: string };

/**
 * What to publish for a choice. `services` is missing while the server was not read: the services
 * are then left out, but stay chosen. A service the server no longer lists is dropped from the
 * choice, so that a later one with the same id does not take its place.
 */
export function shortcutPlan(chosen: readonly ShortcutTarget[], services?: readonly Service[]) {
  const names = new Map(services?.map(({ id, name }) => [id, name]));
  const kept = services
    ? chosen.filter((target) => typeof target === 'string' || names.has(target))
    : chosen;
  const items = kept.flatMap((target): ShortcutItem[] => {
    if (typeof target === 'string') return [{ kind: target }];
    const name = names.get(target);
    return name === undefined ? [] : [{ kind: 'service', id: target, name }];
  });
  return { kept, items };
}

/** The choice with one entry moved a place up or down. */
export function moved(chosen: readonly ShortcutTarget[], index: number, step: -1 | 1) {
  const next = [...chosen];
  const other = index + step;
  if (other >= 0 && other < next.length) [next[index], next[other]] = [next[other]!, next[index]!];
  return next;
}
