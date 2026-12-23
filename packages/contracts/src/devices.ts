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
import { serviceProposalSchema } from './service-schemas.js';
import { serviceSchema } from './service-responses.js';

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

const reviewDeviceSchema = z.object({
  id: z.string(),
  deviceId: z.string(),
  name: z.string(),
  createdAt: z.number(),
  lastUsedAt: z.number().nullable(),
});

/** Separate phone-only credentials, issued and revoked by the signed-in administrator. */
export const reviewDevices = {
  list: defineRoute({
    method: 'GET',
    path: '/api/device-reviews',
    access: 'session',
    response: z.object({ devices: z.array(reviewDeviceSchema) }),
  }),
  issue: defineRoute({
    method: 'POST',
    path: '/api/device-reviews',
    access: 'session',
    body: z.strictObject({
      deviceId: z.string().regex(/^[a-f0-9]{32}$/),
      name: z.string().trim().min(1).max(DEVICE_NAME_MAX),
      confirmed: z.literal(true),
    }),
    response: reviewDeviceSchema.extend({ token: z.string() }),
    status: 201,
  }),
  revoke: defineRoute({
    method: 'DELETE',
    path: '/api/device-reviews/:id',
    access: 'session',
    params: z.strictObject({ id: z.string().regex(/^[a-f0-9]{32}$/) }),
    response: null,
  }),
};

const phoneReviewId = z.string().regex(/^[a-f0-9]{32}$/);
const phoneReviewBefore = serviceSchema.extend({
  allowPrivate: z.union([z.boolean(), z.number()]),
  checkInsecure: z.union([z.boolean(), z.number()]),
});

/** Phone review endpoints use only the separate review credential. */
export const phoneReviews = {
  capabilities: defineRoute({
    method: 'GET',
    path: '/api/phone-review/capabilities',
    access: 'public',
    response: z.object({ version: z.literal(1) }),
  }),
  bind: defineRoute({
    method: 'POST',
    path: '/api/phone-review/bind',
    access: 'device',
    body: z.strictObject({ readToken: z.string().regex(/^hmd_[A-Za-z0-9_-]{20,100}$/) }),
    response: z.object({ ok: z.literal(true) }),
  }),
  revokeSelf: defineRoute({
    method: 'DELETE',
    path: '/api/phone-review/credential',
    access: 'device',
    response: null,
  }),
  list: defineRoute({
    method: 'GET',
    path: '/api/phone-review/proposals',
    access: 'device',
    query: z.strictObject({ after: phoneReviewId.optional() }),
    response: z.object({
      items: z
        .array(
          z.object({
            id: phoneReviewId,
            author: z.string(),
            expiresAt: z.number(),
            supported: z.boolean(),
            state: z.enum(['pending', 'stale', 'unknown']),
          }),
        )
        .max(50),
      next: phoneReviewId.nullable(),
    }),
  }),
  detail: defineRoute({
    method: 'GET',
    path: '/api/phone-review/proposals/:id',
    access: 'device',
    params: z.strictObject({ id: phoneReviewId }),
    response: z.object({
      id: phoneReviewId,
      author: z.string(),
      expiresAt: z.number(),
      before: phoneReviewBefore.nullable(),
      change: serviceProposalSchema,
      version: z.string().regex(/^[a-f0-9]{64}$/),
    }),
  }),
  decide: defineRoute({
    method: 'POST',
    path: '/api/phone-review/proposals/:id/decision',
    access: 'device',
    params: z.strictObject({ id: phoneReviewId }),
    body: z.strictObject({ approve: z.boolean(), version: z.string().regex(/^[a-f0-9]{64}$/) }),
    response: z.object({ state: z.enum(['approved', 'rejected']) }),
  }),
  state: defineRoute({
    method: 'GET',
    path: '/api/phone-review/proposals/:id/state',
    access: 'device',
    params: z.strictObject({ id: phoneReviewId }),
    response: z.object({ state: z.enum(['pending', 'stale', 'unknown']) }),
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
