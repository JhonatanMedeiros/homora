/**
 * The checks Homora runs and the destination policy they go through. Shared by the backend and the
 * remote agent (ADR 0045) so both give the same answer for the same target.
 */
export {
  type CheckResult,
  type ServiceStatus,
  type StatusReason,
  CERT_WARNING_DAYS,
  PingUnavailableError,
  checkService,
  classify,
  isNonHttp,
} from './check-service.js';
export {
  type DestinationPolicy,
  authorizeDestination,
  authorizeHost,
  isPrivateDestination,
} from './network-policy.js';
export {
  type AuthorizedResponse,
  type RequestOptions,
  getAuthorizedJson,
  getAuthorizedResponse,
  isCookieName,
  parseRetryAfter,
} from './network-request.js';
