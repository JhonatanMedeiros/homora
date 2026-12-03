// The policy lives in @homora/checks so the remote agent applies the same one (ADR 0045).
export {
  type DestinationPolicy,
  authorizeDestination,
  authorizeHost,
  isPrivateDestination,
} from '@homora/checks';
