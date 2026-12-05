// The wire types live in @homora/shared so the HTTP contracts can name them.
import {
  RESOURCE_ID_PATTERN,
  type IntegrationResource,
  type ResourceState,
  type ResourceSummary,
  type ResourceType,
} from '@homora/shared';

export {
  RESOURCE_ID_PATTERN,
  type IntegrationResource,
  type ResourceLink,
  type ResourceState,
  type ResourceSummary,
  type ResourceType,
} from '@homora/shared';

/** Compatibility aliases for the original resource integration API. */
export type CoolifyResourceType = ResourceType;
export type CoolifyState = ResourceState;
export type CoolifyResource = IntegrationResource;
export type CoolifySummary = ResourceSummary;
export const COOLIFY_UUID_PATTERN = RESOURCE_ID_PATTERN;
