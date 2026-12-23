// Public interface of the network capability; other folders import only from here.
export {
  type DestinationPolicy,
  authorizeDestination,
  authorizeHost,
  isPrivateDestination,
} from './network-policy.js';
export {
  type AuthorizedResponse,
  type RequestOptions,
  getAuthorizedResponse,
  isCookieName,
} from './network-request.js';
