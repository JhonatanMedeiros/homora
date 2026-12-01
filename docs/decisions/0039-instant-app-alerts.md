# ADR 0039: Instant alerts for the apps

**Status:** Proposed

## Context

The phone app of [ADR 0034](0034-device-apps.md) can notify what its background check finds. Android allows that check
about every 15 minutes and may delay it further, so those notifications are late by nature. The server already sends
outages and recoveries at once to ntfy, Telegram, Discord and webhooks
([notifications](../user-guide/notifications-and-status-page.md)). This record compares ways for the apps to learn of an
outage soon after the server does. It decides nothing about how often the server checks.

## Options

| Option              | Delay           | Who can read the message                                            | The person sets up                                              | Homora would need                                           |
| ------------------- | --------------- | ------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------- |
| ntfy, own server    | Seconds         | The own ntfy server                                                 | A ntfy server and the ntfy app                                  | Nothing: it exists                                          |
| ntfy.sh or Telegram | Seconds         | The operator of that service                                        | The app and a topic or a bot                                    | Nothing: it exists                                          |
| UnifiedPush         | Seconds         | Only the phone (Web Push is encrypted); the push server sees timing | A distributor app, such as ntfy                                 | A native module, stored subscriptions and encrypted sending |
| Firebase (FCM)      | Usually seconds | Google, unless Homora encrypts it                                   | A Firebase project per installation, or trust in a shared relay | A secret on the server and a build with its configuration   |

- **Existing channels.** ntfy and Telegram work today and also reach the watch, because Android mirrors phone
  notifications. A self-hosted ntfy server is reached over a connection the ntfy app keeps open, at some battery cost,
  and the phone must be able to reach it. A public ntfy topic is readable by whoever knows its name. The notification
  belongs to the other app: touching it does not open the service in Homora.
- **UnifiedPush.** An open specification over Web Push (RFC 8030, 8291 and 8292) with no required company. A device
  would have to register an address on the server, which ends the read-only nature of device tokens, and the server
  would send to an address received from a device, which needs the destination checks of other outbound requests.
  People without a distributor app get nothing.
- **Firebase.** Needs Google services on the phone and credentials that cannot ship with a self-hosted project: each
  installation would build its own app, or the project would run a relay that sees who is alerted and when. Both go
  against a product that is useful without outside services.

## Proposed decision

- **Keep instant alerts in the existing channels** and recommend them in the user guide. The notifications of the phone
  app remain a convenience that may be late, and say so.
- **Do not adopt Firebase**, nor run a relay.
- **Consider UnifiedPush later**, only if people ask for instant alerts that open in Homora. It needs its own decision,
  because it gives device tokens a first write.

## Consequences if accepted

- No new code, secret, dependency or outside service.
- Instant alerts need a second app on the phone.
