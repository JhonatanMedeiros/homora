import { stringify } from 'yaml';
import { PORTABLE_ICON, type Service } from '@homora/shared';
import {
  DEVICE_TYPE_TRANSFER_VERSION,
  DEVICES_TRANSFER_VERSION,
  HOUSE_TRANSFER_VERSION,
  TOPOLOGY_TRANSFER_VERSION,
  ICONS_TRANSFER_VERSION,
  INVENTORY_TRANSFER_VERSION,
  RUNBOOKS_TRANSFER_VERSION,
  TRANSFER_VERSION,
  type PortableSummaryLayout,
  type PortableWidget,
  type ExportedSettings,
} from './types.js';

/** The oldest format that can carry what was asked for. */
function versionFor({ inventory, runbooks }: ExportedSettings, services: Service[]) {
  if (inventory?.house) return HOUSE_TRANSFER_VERSION;
  if (inventory?.devices?.some((device) => device.deviceType)) return DEVICE_TYPE_TRANSFER_VERSION;
  if (inventory?.links) return TOPOLOGY_TRANSFER_VERSION;
  if (inventory) return inventory.devices ? DEVICES_TRANSFER_VERSION : INVENTORY_TRANSFER_VERSION;
  if (services.some((service) => PORTABLE_ICON.test(service.icon ?? ''))) {
    return ICONS_TRANSFER_VERSION;
  }
  return runbooks?.length ? RUNBOOKS_TRANSFER_VERSION : TRANSFER_VERSION;
}

/**
 * Serializes groups and cards in current order. Never includes secrets, connections or IDs.
 * Appearance and custom CSS are included when given; the background picture is not (it is part of
 * the database backup, see `bun run backup`).
 */
export type SerializeSettings = ExportedSettings & {
  pages?: string[];
  widgets?: PortableWidget[];
  summaryLayouts?: PortableSummaryLayout[];
};

/** The file's content before it is written as YAML or JSON, so a copy can be reviewed first. */
export function buildConfigurationDocument(
  groups: { name: string; columns?: number | null; page?: string }[],
  services: Service[],
  settings: SerializeSettings = {},
) {
  const names = [...new Set([...groups.map((g) => g.name), ...services.map((s) => s.category)])];
  const document = {
    version: versionFor(settings, services),
    ...(settings.capacity?.length ? { capacity: settings.capacity } : {}),
    ...(settings.heartbeats?.length ? { heartbeats: settings.heartbeats } : {}),
    ...(settings.appearance ? { appearance: { ...settings.appearance, image: null } } : {}),
    ...(settings.customCss && settings.customCss.css.trim() !== ''
      ? { customCss: settings.customCss }
      : {}),
    ...(settings.pages && settings.pages.length > 0 ? { pages: settings.pages } : {}),
    ...(settings.widgets?.length ? { widgets: settings.widgets } : {}),
    ...(settings.summaryLayouts?.length ? { summaryLayouts: settings.summaryLayouts } : {}),
    groups: names.map((name) => {
      const group = groups.find((item) => item.name === name);
      return Object.assign(
        { name },
        group?.columns ? { columns: group.columns } : {},
        group?.page ? { page: group.page } : {},
        {
          services: services
            .filter((service) => service.category === name)
            .sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || a.name.localeCompare(b.name))
            .map((service) =>
              Object.assign(
                { name: service.name, url: service.url },
                service.alias ? { alias: service.alias } : {},
                service.description ? { description: service.description } : {},
                service.icon ? { icon: service.icon } : {},
                service.allowPrivate ? { allowPrivate: true } : {},
                service.openTarget === 'same-tab' ? { openTarget: 'same-tab' as const } : {},
                service.pinned ? { pinned: true } : {},
                service.checkType && service.checkType !== 'http'
                  ? { check: service.checkType }
                  : {},
                service.expectedStatus ? { expectedStatus: service.expectedStatus } : {},
                service.checkUrl ? { checkUrl: service.checkUrl } : {},
                service.checkPath ? { checkPath: service.checkPath } : {},
                service.checkMatch ? { checkMatch: service.checkMatch } : {},
                service.checkInterval ? { interval: service.checkInterval } : {},
                service.links?.length
                  ? {
                      links: service.links.map((link) => ({
                        url: link.url,
                        ...(link.name ? { name: link.name } : {}),
                        ...(link.openTarget ? { openTarget: link.openTarget } : {}),
                        ...(link.type
                          ? { type: { name: link.type.name, color: link.type.color } }
                          : {}),
                      })),
                    }
                  : {},
              ),
            ),
        },
      );
    }),
    ...(settings.runbooks?.length ? { runbooks: settings.runbooks } : {}),
    ...(settings.inventory ? { inventory: settings.inventory } : {}),
  };
  return document;
}

export type ConfigurationDocument = ReturnType<typeof buildConfigurationDocument>;

export function renderConfiguration(document: object, format: 'yaml' | 'json'): string {
  return format === 'json' ? `${JSON.stringify(document, null, 2)}\n` : stringify(document);
}

export function serializeConfiguration(
  groups: { name: string; columns?: number | null; page?: string }[],
  services: Service[],
  format: 'yaml' | 'json',
  settings: SerializeSettings = {},
): string {
  return renderConfiguration(buildConfigurationDocument(groups, services, settings), format);
}
