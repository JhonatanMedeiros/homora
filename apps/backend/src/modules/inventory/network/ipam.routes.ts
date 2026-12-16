import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import {
  inventoryAddressRoutes as addresses,
  inventoryNetworkRoutes as networks,
} from '@homora/contracts';
import { registerRoute } from '../../../core/http/index.js';
import type { PersonWriter } from '../../../core/person-writer.js';
import { createAddress, listAddresses, releaseAddress, updateAddress } from './addresses.js';
import { listNetworks, subnetDetail } from './ipam-views.js';
import {
  createNetwork,
  createVlan,
  removeNetwork,
  removeVlan,
  updateNetwork,
  updateVlan,
} from './networks.js';
import { networkWrite } from './network-write.js';
import { createSubnet, removeSubnet, updateSubnet } from './subnets.js';
import { answer } from '../errors.js';

function registerContextRoutes(app: FastifyInstance, db: DatabaseSync, writer: PersonWriter) {
  const write = networkWrite(writer);
  registerRoute(app, networks.list, () => ({ networks: listNetworks(db) }));
  registerRoute(app, networks.create, ({ body, request, reply }) =>
    write(request, reply, 'new', () => createNetwork(db, body)),
  );
  registerRoute(app, networks.update, ({ params, body, request, reply }) =>
    write(request, reply, params.uid, () => updateNetwork(db, params.uid, body)),
  );
  registerRoute(app, networks.remove, ({ params, request, reply }) =>
    write(request, reply, params.uid, () => removeNetwork(db, params.uid)),
  );
  registerRoute(app, networks.createVlan, ({ params, body, request, reply }) =>
    write(request, reply, params.uid, () => createVlan(db, params.uid, body)),
  );
  registerRoute(app, networks.updateVlan, ({ params, body, request, reply }) =>
    write(request, reply, params.uid, () => updateVlan(db, params.uid, body)),
  );
  registerRoute(app, networks.removeVlan, ({ params, request, reply }) =>
    write(request, reply, params.uid, () => removeVlan(db, params.uid)),
  );
}

export function registerIpamRoutes(app: FastifyInstance, db: DatabaseSync, writer: PersonWriter) {
  registerContextRoutes(app, db, writer);
  const write = networkWrite(writer);
  registerRoute(app, networks.createSubnet, ({ params, body, request, reply }) =>
    write(request, reply, params.uid, () => createSubnet(db, params.uid, body)),
  );
  registerRoute(app, networks.updateSubnet, ({ params, body, request, reply }) =>
    write(request, reply, params.uid, () => updateSubnet(db, params.uid, body)),
  );
  registerRoute(app, networks.removeSubnet, ({ params, request, reply }) =>
    write(request, reply, params.uid, () => removeSubnet(db, params.uid)),
  );
  registerRoute(app, networks.subnet, ({ params, reply }) =>
    answer(reply, () => subnetDetail(db, params.uid)),
  );
  registerRoute(app, addresses.list, ({ query }) => listAddresses(db, query));
  registerRoute(app, addresses.create, async ({ body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const created = createAddress(db, body);
      record('inventory-network', created.uid);
      return created;
    });
  });
  registerRoute(app, addresses.update, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const updated = updateAddress(db, params.uid, body);
      record('inventory-network', params.uid);
      return updated;
    });
  });
  registerRoute(app, addresses.release, ({ params, body, request, reply }) =>
    write(request, reply, params.uid, () => releaseAddress(db, params.uid, body.version)),
  );
}
