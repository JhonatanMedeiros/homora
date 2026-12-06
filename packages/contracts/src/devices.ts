import { z } from 'zod';
import {
  DEVICE_HOSTS_PATH,
  DEVICE_INCIDENTS_PATH,
  DEVICE_RANGES,
  DEVICE_SERVICE_PATH,
  DEVICE_STATUS_PATH,
} from '@homora/device-contract';
import { DEVICE_NAME_MAX } from '@homora/shared';
import {
  deviceHostsSchema,
  deviceIncidentsSchema,
  deviceSchema,
  deviceServiceDetailSchema,
  deviceStatusSchema,
  issuedDeviceSchema,
} from './device-responses.js';
import { defineRoute } from './route.js';

/** Paired phones and watches, managed from the web session. A token is shown once, on issue. */
export const devices = {
  list: defineRoute({
    method: 'GET',
    path: '/api/devices',
    access: 'session',
    response: z.object({ devices: z.array(deviceSchema) }),
  }),
  issue: defineRoute({
    method: 'POST',
    path: '/api/devices',
    access: 'session',
    body: z.object({ name: z.string().trim().min(1).max(DEVICE_NAME_MAX) }).strict(),
    response: issuedDeviceSchema,
    status: 201,
  }),
  revoke: defineRoute({
    method: 'DELETE',
    path: '/api/devices/:id',
    access: 'session',
    params: z.strictObject({ id: z.string() }),
    response: null,
  }),
};

/** What a device token reads; the shapes are `@homora/device-contract`'s. */
export const deviceApi = {
  status: defineRoute({
    method: 'GET',
    path: DEVICE_STATUS_PATH,
    access: 'device',
    response: deviceStatusSchema,
  }),
  hosts: defineRoute({
    method: 'GET',
    path: DEVICE_HOSTS_PATH,
    access: 'device',
    response: deviceHostsSchema,
  }),
  incidents: defineRoute({
    method: 'GET',
    path: DEVICE_INCIDENTS_PATH,
    access: 'device',
    response: deviceIncidentsSchema,
  }),
  service: defineRoute({
    method: 'GET',
    path: DEVICE_SERVICE_PATH,
    access: 'device',
    params: z.object({ id: z.coerce.number().int().positive() }),
    query: z.object({ range: z.enum(DEVICE_RANGES).default('24h') }),
    response: deviceServiceDetailSchema,
  }),
};
