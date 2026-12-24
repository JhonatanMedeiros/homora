---
description: 'Send alerts to email, Telegram, ntfy, Discord, Slack or webhooks, and publish an optional read-only status page.'
---

# Notifications and the public status page

Push alerts to the channels you already use, and an optional read-only status page for visitors.

## Notifications

![Alert channels in Settings](../screenshots/settings-alerts.png)

In **Settings → Channels and defaults**, add a Telegram, ntfy, Discord or Slack channel, or an HTTPS webhook, and use **Send test** to verify
delivery. A test sends a real message. Each channel shows its last successful send, last error and consecutive failed
attempts.

- Each channel has its own message language (new ones start with the interface language). Webhook JSON is
  language-independent.
- The webhook URL, bot token and chat ID are encrypted with the vault key and cannot be viewed again. Keep the database
  and its `.key` backup together.
- Private-network webhook destinations need explicit opt-in; loopback, link-local and other forbidden ranges stay
  blocked. TLS is validated and redirects are not followed.

### Email

Configure one SMTP server in **Settings → Channels and defaults**, then add an email channel with one to five
recipients. Save the server before sending a test email. Each email channel uses the shared server
and its own language. STARTTLS or implicit TLS with a trusted certificate is required, including
for a relay on a private network. Allow private-network access explicitly for a LAN relay; loopback
and link-local destinations remain blocked. Unauthenticated relays are supported over TLS.

The password is encrypted in the vault and never shown again. Leave it blank to keep the saved
password, or clear the username and save to disable authentication. Keep the database and vault key
backup together. SMTP settings and recipients are excluded from portable configuration exports.
A test sends a real email. Relay acceptance does not guarantee delivery to the inbox, and retries
can produce duplicates when the relay accepted only some recipients or a response was lost.

### Telegram

1. Create a bot with BotFather and copy its token.
2. Start a conversation with the bot (or add it to a group) and send it a message.
3. Call `https://api.telegram.org/bot<TOKEN>/getUpdates` and note the message's `chat.id`.
4. Enter the token and the numeric chat ID in Homora.

Protect the token and keep that URL out of shell history and logs.

### Slack

1. In Slack, [create an incoming webhook](https://api.slack.com/messaging/webhooks): create or select an app, enable incoming webhooks, and add a webhook to your workspace. Choose the destination channel and authorize it.
2. In **Settings → Channels and defaults**, choose **Add Slack** and enter the incoming webhook URL. Save and use **Send test**.

The URL is a secret; Homora encrypts it and does not display it again. Slack destinations require HTTPS and cannot use private networks.

### Webhook payload

A webhook receives a JSON `POST` with:

| Field              | Value                                                                      |
| ------------------ | -------------------------------------------------------------------------- |
| `event`            | `down` or `up`; `reported` or `reported-resolved` for a reported incident  |
| `service`          | `id`, `name`, `category` (the URL only if you explicitly enable it)        |
| `status`           | The service status                                                         |
| `reason`           | Why the check failed, if it did                                            |
| `httpStatus`       | The HTTP status code, if any                                               |
| `latencyMs`        | The check latency                                                          |
| `at`               | When it happened                                                           |
| `outageDurationMs` | Time from the first observed failure to confirmed recovery, when available |
| `phase`, `message` | Only for reported incidents: the update's status and text                  |

For `reported` and `reported-resolved`, nothing was measured: `reason` is `manual` and `status`, `httpStatus` and
`latencyMs` are `null`. A receiver that switches on `event` should ignore values it does not know.

Human-readable alerts include the reason, HTTP status and response time when available, and recovery messages the outage duration when known.

### Verifying webhook signatures

Optionally set or generate a signing secret in the webhook form. Copy it to the receiver before saving: Homora encrypts it and cannot display it again. Leave the field blank on edit to keep it, or choose **Clear saved secret** and save to remove it. Channels without a secret remain unsigned. Tests are signed too.

For signed requests, `X-Homora-Timestamp` contains Unix seconds and `X-Homora-Signature` contains `sha256=` followed by the hexadecimal HMAC-SHA256 of the timestamp, a period, and the exact raw request body. Verify before parsing JSON. For example, in plain Node.js:

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

function verifyWebhook(rawBody, timestamp, signature, secret) {
  if (!/^\d{1,12}$/.test(timestamp ?? '') || !/^sha256=[0-9a-f]{64}$/.test(signature ?? ''))
    return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest();
  const received = Buffer.from(signature.slice(7), 'hex');
  return timingSafeEqual(expected, received);
}
```

Pass the unmodified body as a `Buffer` and the two header values as strings. Keep the receiver's clock synchronized; the recommended five-minute tolerance limits the replay window. To reject replays within that window, record accepted signatures until they expire and reject duplicates atomically. Retries are signed again with a fresh timestamp and may still represent the same event, so make processing idempotent where needed.

### When messages are sent

- An initial failed check emits `down`, and recovery after a notified outage emits `up`.
- An unknown result alone emits nothing and does not erase the last known state.
- Reporting an incident by hand emits `reported`, and its **Resolved** update emits `reported-resolved`, with your
  message. Other updates send nothing, and reported incidents add nothing to the in-app inbox.
- Repeated outages within five minutes are suppressed, and so are their recoveries.
- Changing a service's monitoring configuration starts a new baseline.
- Automatic deliveries with retryable failures get up to five attempts within 24 hours of the first attempt; a retry
  can duplicate a message if the response was lost. Queued work and attempts are stored in the database and recovered
  after restart.

### Alert center

![The Alert center](../screenshots/alert-center.png)

Open **Alert center** from the navigation to review delivery history and individual attempts, routing decisions,
related notification groups, and scheduled reminders or escalations. Use the page controls to move through older
records. The displayed time zone follows [Date and time](appearance.md#date-and-time). An accepted delivery means the provider accepted the request;
it does not prove the final recipient received it. An unknown outcome means Homora cannot establish whether that
attempt reached the provider. Grouping reflects shared selection and timing, not a demonstrated cause.

The **Incidents** view distinguishes open, acknowledged and resolved incidents, including probes. Acknowledging an
open incident records who acknowledged it and stops future reminders and escalations; it does not resolve the
incident. A notification already being sent can still arrive. Automatic recovery remains subject to the monitoring
threshold, and a manually reported incident is resolved through its existing update workflow.
Measurement incidents are listed separately for Homora and remote sources. Their acknowledgement also stops future
follow-ups without closing the incident; monitoring determines recovery. The affected-check count does not establish
the cause of the measurement failure.

Delivery, follow-up, group and paired-decision history defaults to 90 days and 10,000 records per category. Set `HOMORA_ALERT_HISTORY_DAYS` (1–3650) and
`HOMORA_ALERT_HISTORY_ENTRIES` (100–1,000,000) before starting Homora to change these limits. Cleanup runs in bounded
batches and keeps pending work and evidence still needed for recovery, so the limits are targets rather than hard
caps. The deliveries view shows the effective limits and the number of removed delivery records.
For a failed delivery, **Retry delivery** asks for confirmation and creates a separate audited delivery. The channel
must still be enabled and every event in a group must still be current; an acknowledged or resolved follow-up cannot
be retried. Tests can be run again from channel settings. An uncertain outcome is not offered for retry because the
provider may already have accepted it.

Under **Silences**, create a temporary suppression with a reason and a duration from one minute to 30 days. Choose up
to 100 values in each category to restrict it by service or probe, group, event type or severity. Values within a
category are alternatives; every selected category must match. An empty category matches all values, and leaving
every category empty silences every alert, so review the confirmation before creating it. A silence affects external
notifications only: monitoring, incidents and the in-app inbox continue. Maintenance remains separate. Cancel an
active silence to allow matching notifications again; an incident still open may generate a current-state notice.
The history shows the scope, author, expiration and cancellation details.

Under **Routing rules**, set a unique non-negative priority, optional match conditions and an explicit action. Enabled
rules are considered in increasing priority order and the first match wins. If no rule matches, the alert goes to all
enabled channels, except measurement failures and recoveries, which require a matching rule. These events report that
monitoring could not reliably measure checks; they do not establish why. With no eligible channels the decision is still recorded. A discard action suppresses external
delivery and asks for confirmation. Use **Simulate routing** to evaluate the saved rules without sending a message;
the chosen service and group are a hypothetical combination, so check that they belong together.

While editing a rule, **Compare with the saved rules** replays up to 200 recent events of this installation (from the
last 30 days) through the saved rules and through your draft, and reports how many notices would go to other channels,
would newly be suppressed or stop being suppressed, and would be grouped differently, with the names of the channels
that would gain or lose notices. Events that are already silenced are counted apart: a rule change does not affect
them. With fewer than 20 events the answer says there is not enough history, because zero changes then proves
nothing. The comparison sends no message, saves nothing and changes no rule; nothing is applied until you press
**Save**. It covers only the events in the sample.

A delivery rule can group events by service or probe, or by service group, for a window of one to 900 seconds. Weekly
notification hours use an IANA time zone and may cross midnight; `24:00` means the end of the selected day. When
clocks repeat a local minute, both occurrences match; a skipped local minute never occurs. Outside a window, delivery
is deferred. Silences take precedence and maintenance remains independent. Add up to ten reminder or escalation steps,
each with a deadline, channels and optional bounded repetitions. Acknowledgement or resolution stops future steps; a
discard rule does not execute them. If someone changes a rule while you edit or delete it, Homora reports a conflict
and keeps the newer version so you can reload and review.

While you edit notification hours, a weekly ruler shows the windows on each day and whether the current time in the
chosen time zone falls inside them.

Use **Transfer alert rules** to download a separate JSON file or paste one for import. The file includes monitor,
group and channel names, so share it carefully; it does not contain channel destinations or secrets. Map every referenced
monitor, group and channel explicitly, then preview and confirm. Rules with missing mappings or occupied priorities
are skipped, and existing rules and channels are not overwritten. If configuration changes after preview, generate
a new preview before importing. Active silences, delivery history and acknowledgements are not transferred.

### In-app notifications

The bell shows unread service and probe outage and recovery notifications, even without an external channel. Reading does
not acknowledge or mute an incident. The inbox keeps up to 90 days and 10,000 events (older ones are removed, unread
included).

## Public status page (optional, read-only)

![The public status page](../screenshots/public-status.png)

Homora can publish a minimal, read-only page at `/status`, so others can see what is up without signing in. It is
**closed by default**: nothing is public until an administrator enables it in **Settings** and marks each service with
**Show on the public status page** in its form.

### What visitors see

Only the service name, group, online/offline/unknown state, last check time, 24 hourly bars and the 24-hour uptime
percentage. Never URLs, descriptions, addresses, latency, HTTP codes, failure reasons or internal IDs.

Incident updates you mark **Show on the public status page** appear under their incident with their status, time and
message (up to 10 per incident). Private updates and who wrote them never do. An incident you reported appears only
when its service is public and it has at least one public update.

### How it works

- The page calls only `GET /api/public/status`, one anonymous API path, limited to 60 requests per minute per client
  and cached for 15 seconds.
- With the page disabled or no public service, it answers `404 not-found`.
- Imports and agent proposals never make a service public.

### Settings

Settings shows the page address, an optional description (up to 160 characters, visible to anyone with the link) and a
preview of exactly what visitors will see. Changes are recorded in the activity feed.

### Behind a proxy or gateway

- The per-client limit needs the real client address. Configure trusted proxy addresses and ensure the proxy safely sets
  `X-Forwarded-For` (see [Deployment](deployment.md#deployment-scenarios)), or every visitor shares one limit.
- Behind Cloudflare Access or a similar gateway, `/status` and `/api/public/status` need a separate hostname or a bypass
  policy, or visitors are still asked to sign in.
- Exposing the page to the internet is your decision: review what is marked public first.

### Status badges

For each public monitor, the public status settings offer Markdown and HTML snippets for a small
badge showing its name and current state. The badge is available only while the page is enabled and
the monitor is public. Its address uses a random identifier; anyone with the address can see the
badge. Responses may be cached for 15 seconds. Your gateway must also permit
`/api/public/badge/<slug>.svg` for visitors to see badges.
