/** Networks, VLANs, subnets and addresses, through the same rules as typing them in. */
import type { InventorySection } from '@homora/contracts';
import {
  inventoryAddresses,
  inventoryNetworks,
  inventorySubnets,
  inventoryVlans,
  syncDatabase,
} from '@homora/db';
import { formatCidr, ipKey, parseCidr, parseIp } from '@homora/shared';
import { createAddress } from '../network/index.js';
import { assetRow } from '../lookups.js';
import { createNetwork, createVlan } from '../network/index.js';
import { createSubnet } from '../network/index.js';
import { attempt, local, localOrNull, notice, type ImportContext } from '../transfer-context.js';

/** Records the reuse of what is already here under another id. */
function reuse(context: ImportContext, fileUid: string, found: { uid: string }, name: string) {
  context.ids.set(fileUid, found.uid);
  if (found.uid !== fileUid) notice(context, 'reused', name);
}

export function writeNetworks(context: ImportContext, section: InventorySection) {
  for (const { uid, name, note } of section.networks) {
    const found = syncDatabase(context.db)
      .select()
      .from(inventoryNetworks)
      .all()
      .find(
        (row) =>
          row.uid === uid || row.name.toLocaleLowerCase('en') === name.toLocaleLowerCase('en'),
      );
    if (found) reuse(context, uid, found, name);
    else attempt(context, name, () => createNetwork(context.db, { name, note }, { uid }));
  }
}

const networkId = (context: ImportContext, fileUid: string) =>
  syncDatabase(context.db)
    .select()
    .from(inventoryNetworks)
    .all()
    .find((row) => row.uid === local(context, fileUid))?.id;

export function writeVlans(context: ImportContext, section: InventorySection) {
  for (const { uid, networkUid, tag, name, note } of section.vlans) {
    const inside = networkId(context, networkUid);
    const found = syncDatabase(context.db)
      .select()
      .from(inventoryVlans)
      .all()
      .find((row) => row.uid === uid || (row.networkId === inside && row.tag === tag));
    if (found) reuse(context, uid, found, name);
    else
      attempt(context, name, () =>
        createVlan(context.db, local(context, networkUid), { tag, name, note }, { uid }),
      );
  }
}

/** One spelling per range, so two ways of writing it still match. */
const canonical = (text: string) => {
  const range = parseCidr(text);
  return range ? formatCidr(range) : text;
};

export function writeSubnets(context: ImportContext, section: InventorySection) {
  for (const { uid, networkUid, vlanUid, ...input } of section.subnets) {
    const inside = networkId(context, networkUid);
    const range = canonical(input.cidr);
    const found = syncDatabase(context.db)
      .select()
      .from(inventorySubnets)
      .all()
      .find(
        (row) => row.uid === uid || (row.networkId === inside && canonical(row.cidr) === range),
      );
    if (found) reuse(context, uid, found, input.name);
    else
      attempt(context, input.name, () =>
        createSubnet(
          context.db,
          local(context, networkUid),
          { ...input, vlanUid: localOrNull(context, vlanUid) },
          { uid },
        ),
      );
  }
}

/** A released address is history: it takes no part in what must be unique now. */
function addReleased(context: ImportContext, item: InventorySection['addresses'][number]) {
  const store = syncDatabase(context.db);
  const subnet = store
    .select()
    .from(inventorySubnets)
    .all()
    .find((row) => row.uid === local(context, item.subnetUid));
  const ip = parseIp(item.address);
  if (!subnet || !ip) return notice(context, 'not-added', item.address);
  const asset = item.assetUid ? assetRow(context.db, local(context, item.assetUid)).id : null;
  attempt(context, item.address, () => {
    const now = Date.now();
    store
      .insert(inventoryAddresses)
      .values({
        uid: item.uid,
        networkId: subnet.networkId,
        subnetId: subnet.id,
        address: item.address,
        addressKey: ipKey(ip),
        assetId: asset,
        status: item.status,
        label: item.label,
        note: item.note,
        releasedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  });
}

export function writeAddresses(context: ImportContext, section: InventorySection) {
  const held = new Set(
    syncDatabase(context.db)
      .select({ uid: inventoryAddresses.uid })
      .from(inventoryAddresses)
      .all()
      .map((row) => row.uid),
  );
  for (const item of section.addresses) {
    const { uid, released, ...input } = item;
    // An address of a record that was already here stays as this installation has it.
    if (input.assetUid !== null && !context.fresh.has(input.assetUid)) continue;
    if (held.has(uid)) continue;
    if (released) addReleased(context, item);
    else
      attempt(context, input.address, () =>
        createAddress(
          context.db,
          {
            ...input,
            subnetUid: local(context, input.subnetUid),
            assetUid: localOrNull(context, input.assetUid),
          },
          { uid },
        ),
      );
  }
}
