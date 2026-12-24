/** Which held sightings still speak for now: inside their validity, from a source still consented. */
import type { DatabaseSync } from 'node:sqlite';
import { sightingSchema, type DeviceSighting } from '@homora/contracts';
import {
  integrationInstances,
  inventoryDeviceSightings,
  inventoryDeviceSources,
  inventoryNetworks,
  syncDatabase,
} from '@homora/db';
import { eq, type SQL } from 'drizzle-orm';
import { isRandomizedMac } from '@homora/shared';

const sightings = inventoryDeviceSightings;
const sources = inventoryDeviceSources;

/** A sighting with the record and network ids, which no response carries. */
export type HeldSighting = DeviceSighting & {
  assetId: number | null;
  networkId: number | null;
  accessPointKey: string | null;
};

/** A source that lost consent, or changed where it points, stops speaking at once. */
function statusOf(
  row: typeof sightings.$inferSelect,
  consented: boolean,
  now: number,
): DeviceSighting['status'] {
  if (row.endedAt !== null) return 'ended';
  if (!consented) return 'paused';
  return now > row.validUntil ? 'expired' : 'current';
}

export function readSightings(db: DatabaseSync, now: number, where?: SQL): HeldSighting[] {
  return syncDatabase(db)
    .select({
      row: sightings,
      connectionName: integrationInstances.name,
      individual: sources.individual,
      generation: sources.generation,
      networkUid: inventoryNetworks.uid,
      networkName: inventoryNetworks.name,
    })
    .from(sightings)
    .innerJoin(integrationInstances, eq(integrationInstances.id, sightings.connectionId))
    .leftJoin(sources, eq(sources.connectionId, sightings.connectionId))
    .leftJoin(inventoryNetworks, eq(inventoryNetworks.id, sightings.networkId))
    .where(where)
    .orderBy(sightings.lastSeenAt, sightings.id)
    .all()
    .map(({ row, connectionName, individual, generation, networkUid, networkName }) => ({
      id: row.id,
      assetId: row.assetId,
      networkId: row.networkId,
      accessPointKey: row.accessPointKey,
      source: { connectionId: row.connectionId, name: connectionName },
      network: networkUid ? { uid: networkUid, name: networkName! } : null,
      address: row.address,
      mac: row.mac,
      randomized: row.mac ? isRandomizedMac(row.mac) : false,
      hostname: row.hostname,
      linkType: row.linkType,
      presence: row.presence,
      accessPoint: row.accessPointName ?? row.accessPointKey,
      band: row.band,
      signalDbm: row.signalDbm,
      signalPercent: row.signalPercent,
      firstSeenAt: row.firstSeenAt,
      lastSeenAt: row.lastSeenAt,
      validUntil: row.validUntil,
      endedAt: row.endedAt,
      status: statusOf(row, individual === true && generation === row.generation, now),
    }));
}

/** The contract drops what it does not declare, the linked record included. */
export const sightingView = (held: HeldSighting): DeviceSighting => sightingSchema.parse(held);
