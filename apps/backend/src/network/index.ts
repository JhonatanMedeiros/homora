// Public interface of the network capability; other folders import only from here.
export {
  type DestinationPolicy,
  authorizeDestination,
  isPrivateDestination,
} from './network-policy.js';
export {
  type AuthorizedResponse,
  type RequestOptions,
  getAuthorizedResponse,
} from './network-request.js';
