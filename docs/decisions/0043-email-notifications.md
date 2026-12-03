# ADR 0043: Email notifications over SMTP

Status: Accepted (2026-12-02; maintainer approved implementation in the issue session)

## Context

Issue [#441](https://github.com/JhonatanMedeiros/homora/issues/441) asks for email alerts without
requiring a chat service. Today `notifications/notification-delivery.ts` sends HTTP notifications
through `getAuthorizedResponse`, with a bounded in-memory queue and up to three attempts. SMTP is
not HTTP: `network/authorizeDestination` currently accepts only HTTP(S) origins, and its caller
must connect to the returned address. The HTTP transport cannot safely be reused as an SMTP client.
The vault seals channel destinations; the transfer serializer does not export notification credentials.
[ADR 0005](0005-status-transition-notifications.md) describes best-effort delivery, and
[ADR 0015](0015-configuration-transfer-boundary.md) describes credential-free transfer.
[ADR 0021](0021-monitoring-private-tls-trust.md) limits private CA and insecure TLS options to
monitoring; neither grants trust to SMTP.

## Decision

### Client and transport

Use a maintained Nodemailer release from its supported major, pinned in the lockfile and reviewed
for advisories at implementation. The npm registry reported version 10.6.3 at approximately
1.82 MB unpacked, with no runtime dependencies, on 2026-12-02. It supports implicit TLS, mandatory
STARTTLS and SMTP AUTH ([transport documentation](https://nodemailer.com/smtp)). Configure only
username/password authentication or no authentication; do not enable OAuth, proxies, pooling,
attachments, file or URL content, debug output, or arbitrary transport options. No credentials may
be sent before TLS is established. STARTTLS must be required, with no plaintext fallback; implicit
TLS is the other mode. An unauthenticated relay still requires TLS. The settings form offers no
certificate verification bypass or custom CA in this first version.

Nodemailer has published security fixes, including
[SMTP command injection](https://github.com/nodemailer/nodemailer/security/advisories/GHSA-vvjj-xcjg-gr5g)
and [TLS server-name cache confusion](https://github.com/nodemailer/nodemailer/security/advisories/GHSA-6vj9-mwq6-2f5v).
The latter was fixed in 10.0.2; use a supported, patched release and keep it updated. Strict input
validation, pinned connections and an explicit TLS identity remain Homora's responsibility.

Extend `apps/backend/src/network/` with a protocol-neutral host/port authorization primitive that
shares the existing address classification and all-address rejection rules; preserve the existing
HTTP origin checks and behavior. SMTP accepts one configured host and port, never a URL, proxy,
redirect or server-directed alternate host. Resolve once per attempt, reject the entire answer if
any address is forbidden or private without explicit server-level opt-in, and connect only to the
selected authorized IP. Loopback, link-local, mapped and other forbidden addresses remain forbidden
regardless of opt-in. Connect directly to that IP without Nodemailer's DNS lookup or connection
pooling; set the original hostname explicitly for SNI and certificate hostname verification for
both TLS modes (for an IP literal, verify against the IP). Verify this path with tests, including
rebind and mixed-answer cases. Do not construct an HTTP URL to evade the existing scheme check.

Use bounded DNS/connect, greeting, read/inactivity and whole-attempt deadlines, destroying the
socket on expiry; start with a 5-second connect/greeting bound and a 15-second total bound. Limit
serialized message size to 64 KiB before sending and bound server replies as well. Keep TLS chain
and hostname validation enabled. SMTP responses and library errors are untrusted: map them to
stable safe errors, never log protocol traffic, credentials, message bodies or raw server replies.
The settings test and normal delivery use the same authorization and transport path.

### Configuration and secrets

Store one optional global SMTP server configuration: host, port, TLS mode, private-network opt-in,
optional username, sender address, and a vault-sealed password. Email channels retain their normal
name, enabled state, locale and include-URL preference plus recipient addresses; they do not carry
server credentials. The administrator can save settings and send a test email to a validated
explicit recipient. A missing server configuration disables email delivery, without affecting other
channels. Changing the server affects all email channels. Require username and password together
when authentication is enabled, allow an explicit switch to unauthenticated mode, and treat a blank
password on editing an authenticated configuration as keep-existing; clearing authentication must
be explicit. Return only a `hasPassword` indicator, never the password. Protect settings and test
routes with the existing administrator session boundary; MCP gains no SMTP configuration or send
capability.

Add an additive migration with preservation tests. Include any new sealed password in
`hasSealedValues` so a missing vault key is never silently replaced, and follow the existing database
and vault-key backup/restore lifecycle. The password never enters API responses, logs, errors,
portable exports or fixtures. Existing channel destinations are sealed; seal recipient addresses too,
and keep them out of logs and portable exports. The authenticated settings UI may display saved
recipients for editing, but never the password. Revalidate stored configuration after unsealing.
Do not export SMTP settings or email channel destinations in portable configuration; restoring an
installation backup requires its matching vault key.

### Messages and delivery

Reuse `notificationText` and the channel locale for a plain-text body, with the existing optional
service URL behavior. Localize a subject containing the service name and down/recovered state in
English and Brazilian Portuguese. Reject CR and LF in configured sender and recipient addresses;
normalize untrusted service names to a single bounded line for the subject and reject any remaining
CR/LF before handing headers to the library. Use a strict, bounded single-mailbox address format,
without display names, comments, address lists or control characters; use the same validated
addresses for the headers and SMTP envelope. Reject ambiguous inputs instead of relying on a mail
parser to interpret them. Limit a channel to 1–5 distinct recipients, each at most 254 bytes.
Limit and validate the sender and test recipient identically.

Put event delivery through the existing queue, cooldown, failure reporting and retry policy; the
settings test is an explicit synchronous action, like the existing channel test. SMTP acceptance
means accepted by the relay, not delivered to an inbox. Treat partial recipient acceptance as a
failure with a safe generic result; retries can duplicate mail for accepted recipients, as can an
ambiguous timeout after DATA. The current queue is best effort, bounded and lost on restart; this
decision does not add durable delivery or per-recipient retry state.

## Alternatives and consequences

- A minimal in-project SMTP client avoids a dependency, but would make Homora maintain protocol
  parsing, TLS upgrade, authentication, MIME encoding and security fixes. Nodemailer adds package
  size and an update obligation, but has maintained STARTTLS, implicit TLS and AUTH support and a
  public advisory process. Its security history requires active patching, not blind trust.
- Server settings per channel allow different relays but duplicate passwords and private-network
  grants. A global server is simpler for the single-administrator installation; multiple relays
  can be designed later.
- Plaintext SMTP, including unauthenticated LAN relay traffic, would support more legacy relays but
  exposes alert contents and allows tampering. Require TLS even for private relays. A custom CA or
  insecure exception would broaden trust and needs separate review.
- More recipients or rich HTML add parsing, privacy and abuse surface. Five plain-text recipients
  cover a small household without introducing mailing-list management. SMTP itself cannot guarantee
  final delivery; use a mail provider or relay's own delivery logs to investigate downstream failures.

## Validation required

Before implementation is considered complete, test against an in-process fake SMTP server, never a
real service in automated tests. Cover STARTTLS, implicit TLS, authenticated and unauthenticated
sessions, mandatory upgrade/no downgrade, invalid certificate and hostname rejection, DNS pinning,
private opt-in and forbidden addresses, mixed DNS answers, connection/read/total timeouts, size
bounds, malformed addresses and CR/LF injection. Exercise partial acceptance and retry behavior,
queue isolation, safe errors/logs, no password in responses or exports, blank-password preservation,
explicit auth removal, missing vault key and migration/data preservation. Use controlled network
injection for the loopback fake server without weakening production destination policy.

Verify both languages, keyboard use, narrow and wide screens, light and dark themes, loading and
error states; document the new settings and operational limits in English and Brazilian Portuguese.
Run the project checks and required frontend/API end-to-end checks. Report real mail-server
validation separately as done or pending; no live server has been tested for this proposal.
