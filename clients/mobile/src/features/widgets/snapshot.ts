import { mobileDark, mobileLight, type MobileColors } from '@homora/design-tokens';
import type { DeviceStatus } from '@homora/device-contract';
import type { ThemePreference, WidgetScope } from '../../data/preference-values.ts';

/** What the home screen receives. Pure, so that it is tested without a device. */

export function homeSnapshot(
  pairing: string,
  status: DeviceStatus,
  favorites: ReadonlySet<number>,
) {
  const updatedAt = Date.parse(status.generatedAt);
  return {
    pairing,
    updatedAt: Number.isFinite(updatedAt) ? updatedAt : null,
    services: status.services.map(
      ({ id, name, status: state, maintenance, degraded, groupId }) => ({
        id,
        name,
        state,
        maintenance,
        degraded,
        groupId,
        favorite: favorites.has(id),
      }),
    ),
    groups: status.groups.map(({ id, name }) => ({ id, name })),
    // Null says the server sends no summary, which is not the same as no reference marked.
    network:
      status.network?.links.map(({ kind, state, total, answering, stale }) => ({
        kind,
        state,
        total,
        answering,
        stale,
      })) ?? null,
  };
}

const palette = ({
  ink,
  muted,
  card,
  hero,
  heroInk,
  heroMuted,
  ember,
  ok,
  down,
  warn,
}: MobileColors) => ({
  ink,
  muted,
  card,
  hero,
  heroInk,
  heroMuted,
  ember,
  ok,
  down,
  warn,
});

export const homeAppearance = (theme: ThemePreference, discreet: boolean) => ({
  theme,
  discreet,
  light: palette(mobileLight),
  dark: palette(mobileDark),
});

/** The choice every widget shared before each one had its own, as the native side reads it. */
export const sharedSelection = (scope: WidgetScope) =>
  scope.kind === 'group' ? { scope: scope.kind, id: scope.id } : { scope: scope.kind };
