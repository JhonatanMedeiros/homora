# ADR 0072: Review agent proposals with a separate phone credential

**Status:** Accepted

## Context

The phone and watch share a read-only device token. A person wants to review an agent's proposal
from the phone without giving the watch or the device token permission to change configuration.
Agent content is untrusted, and a decision must apply exactly the representation reviewed.

## Decision

- A signed-in administrator explicitly grants a separate, revocable phone review credential for
  an existing device token. The secret is shown once over HTTPS and the database stores only its
  hash. Pairing verifies both credentials belong to the same device. The phone keeps the review
  credential separately in Android secure storage and never includes it in Wear OS or widget data.
- Review routes use this credential, not a web session or the read-only token. They are rate
  limited, paginated and not cacheable. Capability detection lets an updated phone recognize an
  older server without mistaking it for a revoked credential. Revocation also follows removal of
  the associated device token.
- The initial decision scope is individual service creation, editing and deletion. Agent identity
  changes, connection suggestions, batches and unknown types are web-only. A URL containing
  credentials, query or fragment is not returned for phone review. The phone renders the complete
  supported representation as text and asks for explicit confirmation. The review version binds
  the representation and relevant configuration to the decision; the server rechecks the
  credential, version, state, deadline and batch membership in the decision transaction. The
  existing review service records the device identifier and outcome, and approval invalidates the
  monitor as it does on the web.
- Proposal notifications are local and opt-in, separate from service alerts. Their first successful
  synchronization records the current pending IDs; later checks schedule generic notices for new,
  still-valid proposals. Stored IDs are scoped to the pairing and bounded. Stable notification IDs
  reduce duplicates across interruptions, but do not promise exactly-once delivery. Android may
  delay background work. Notification data contains only opaque proposal and pairing IDs; opening
  a notification for another server never switches servers silently.
- A full database backup contains credential hashes and can restore a previously revoked grant.
  Portable configuration exports contain no review credentials. Operators must review credentials
  after restoring a backup. A phone reinstall loses its secure credential and seen-ID baseline.

## Consequences

Possession of the review credential permits decisions within its scope; phone screen protection is
not server authorization. The credential cannot be used on device-status routes or sent to the
watch. A removed pairing is revoked before the phone forgets it; when the server cannot be reached,
the person must reconnect or revoke it on the web. No direct action from a notification or watch,
external push service, batch decision or infrastructure write is introduced.
