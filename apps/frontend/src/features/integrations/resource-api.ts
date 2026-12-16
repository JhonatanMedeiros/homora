import type { Service } from '@homora/shared';
import { resourceLinks, services } from '@homora/contracts';
import type { ResourceType } from '@homora/integrations';
import { connectionCall } from './connections/index';
import { api } from '@/lib/api-client';

export type LinkTarget = {
  integrationId: number;
  resourceUuid: string;
  resourceType: ResourceType;
  /** Values the user reviewed; a later difference is flagged, never applied on its own. */
  name: string;
  url: string | null;
};

export const putLink = (serviceId: number, target: LinkTarget) =>
  connectionCall(api.request(resourceLinks.set, { params: { id: serviceId }, body: target }));

export const deleteLink = (serviceId: number) =>
  connectionCall(api.request(resourceLinks.remove, { params: { id: serviceId } }));

export type NewCard = {
  name: string;
  url: string;
  category: string;
  description?: string;
  icon?: string;
  /** Discovered data never enables private-address monitoring unless the user ticks it. */
  allowPrivate: boolean;
};

/** Creates a card; the response carries its id. */
export async function createCard(card: NewCard): Promise<number> {
  const created = await connectionCall(api.request(services.create, { body: card }));
  return created.id;
}

/**
 * Applies a reviewed name and address to an existing card (explicit user action only). The rest of
 * the card is sent back unchanged; the host link is omitted, which leaves it as it is.
 */
export function updateCard(service: Service, change: { name: string; url: string }) {
  return connectionCall(
    api.request(services.update, {
      params: { id: service.id },
      body: {
        description: service.description,
        icon: service.icon,
        category: service.category,
        allowPrivate: service.allowPrivate,
        checkInsecure: service.checkInsecure,
        checkType: service.checkType,
        expectedStatus: service.expectedStatus,
        checkPath: service.checkPath,
        checkUrl: service.checkUrl,
        checkMatch: service.checkMatch,
        checkInterval: service.checkInterval,
        ...change,
      },
    }),
  );
}
