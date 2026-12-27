/** What the guide of the Network page still has to teach, read from what is already set up. */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import type { NetworkGuide } from '@homora/contracts';
import {
  integrationInstances,
  inventoryDevices,
  inventoryDeviceSources,
  inventoryHouseRooms,
  inventoryTopologyLinks,
  syncDatabase,
} from '@homora/db';
import { NETWORK_GUIDE_STEPS, type NetworkGuideStepId } from '@homora/shared';
import { readSetting, writeSetting } from '../../../core/app-settings.js';
import {
  isConnectivityReference,
  monitoringTargets,
  referenceKind,
  resolveCheckTarget,
} from '../../monitoring/index.js';
import type { Collects } from '../devices/index.js';

const KEY = 'network-guide';

type Stored = { dismissed: boolean; skipped: NetworkGuideStepId[] };

function readStored(db: DatabaseSync): Stored {
  try {
    const raw = JSON.parse(readSetting(db, KEY) ?? '{}') as Partial<Stored>;
    const skipped: readonly unknown[] = Array.isArray(raw.skipped) ? raw.skipped : [];
    return {
      dismissed: raw.dismissed === true,
      skipped: NETWORK_GUIDE_STEPS.filter((id) => skipped.includes(id)),
    };
  } catch {
    // A damaged value shows the guide again rather than breaking the page.
    return { dismissed: false, skipped: [] };
  }
}

/** A reference outside the local network, which is the only kind that says something about it. */
function watchesInternet(db: DatabaseSync) {
  return monitoringTargets(db).some((monitor) => {
    if (!isConnectivityReference(monitor)) return false;
    try {
      return referenceKind(resolveCheckTarget(monitor)) === 'public';
    } catch {
      return false;
    }
  });
}

function stepsDone(db: DatabaseSync, collects: Collects): Record<NetworkGuideStepId, boolean> {
  const store = syncDatabase(db);
  const source = store
    .select({ type: integrationInstances.type })
    .from(integrationInstances)
    .all()
    .some((connection) => collects(connection.type));
  const registered = store.select().from(inventoryDevices).limit(1).get() !== undefined;
  const collecting = store
    .select()
    .from(inventoryDeviceSources)
    .where(eq(inventoryDeviceSources.individual, true))
    .limit(1)
    .get();
  const entry = store
    .select()
    .from(inventoryTopologyLinks)
    .where(and(eq(inventoryTopologyLinks.internet, true), isNull(inventoryTopologyLinks.endedAt)))
    .limit(1)
    .get();
  return {
    internet: watchesInternet(db),
    source,
    // Without a source, the devices are the ones a person registers.
    devices: collecting !== undefined || (!source && registered),
    names: registered,
    entry: entry !== undefined,
    house: store.select().from(inventoryHouseRooms).limit(1).get() !== undefined,
  };
}

export function readGuide(db: DatabaseSync, collects: Collects): NetworkGuide {
  const { dismissed, skipped } = readStored(db);
  const done = stepsDone(db, collects);
  return {
    dismissed,
    steps: NETWORK_GUIDE_STEPS.map((id) => ({
      id,
      done: done[id],
      skipped: skipped.includes(id),
    })),
  };
}

export function saveGuide(db: DatabaseSync, change: Partial<Stored>) {
  const current = readStored(db);
  writeSetting(
    db,
    KEY,
    JSON.stringify({
      dismissed: change.dismissed ?? current.dismissed,
      skipped: change.skipped ?? current.skipped,
    }),
  );
}
