// Public interface of the HTTP plumbing that modules build their routes with.
export { registerRoute, type ContractRouteOptions, type RouteContext } from './contract-route.js';
export {
  ERROR_MESSAGES,
  errorBody,
  type ErrorCode,
  InputError,
  sendSanitizedError,
} from './errors.js';
export { parseId } from './params.js';
export {
  AGENT_MCP_ROUTE,
  AUTH_FLOW_ROUTE,
  DEVICE_ROUTE,
  MACHINE_PUSH_ROUTE,
  PUBLIC_ROUTE,
  SESSION_ROUTE,
} from './route-access.js';
