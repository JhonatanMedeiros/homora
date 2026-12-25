# Phone and watch apps

Homora has two small Android apps for checking services. The watch and the device status token are
read-only; the phone can also review supported proposals when granted a separate credential. They
are not in any store: you install their APK files yourself.

| App                        | Shows                                                                        |
| -------------------------- | ---------------------------------------------------------------------------- |
| Phone (Android)            | Service cards that open each service, five home screen widgets and shortcuts |
| Watch (Wear OS 3 or newer) | Service list, two tiles and four watch face complications                    |

## Before you start

- A Homora version that has **Settings › Phone and watch**.
- An **HTTPS** address of your server that the phone and the watch can reach, with a certificate Android already trusts.
  Plain HTTP and self-signed certificates are refused. See [deployment](deployment.md); a reachable address does not by
  itself make an installation safe to expose.

## What a device token can read

A token reads, and cannot change, the names of your services, their state (including slow ones), maintenance and
incidents in progress, groups, favorites, icons, the **addresses** of each card and its extra links, and the history of
each service: availability, latency and when its latest incidents started and ended, and maintenance windows
without their notes. With a source set up, it also reads the name,
state and load of your [hosts](#hosts-and-containers-on-the-phone) and the names of containers and machines needing
attention. It does not read check addresses,
check settings, failure details, descriptions or passwords, and a user or password written inside an address is removed.
It also reads the [network summary](#network-summary), which is counts and times only.

Every token receives this, including those created before addresses were added. Whoever has a token learns what you run
and where: if a phone or watch is lost, revoke its token in **Settings › Phone and watch**. The watch app shows names, state,
latency and availability, and no addresses.

## Install

A [release](https://github.com/JhonatanMedeiros/homora/releases) may include two files, `homora-phone-<version>.apk`
(64-bit ARM phones) and `homora-watch-<version>.apk`. Releases without them can be installed by
[building the apps](https://github.com/JhonatanMedeiros/homora/blob/main/clients/README.md).

- **Phone:** download the phone file on the phone, open it and allow the installation when Android asks.
- **Watch:** enable wireless debugging on the watch and install the watch file from a computer with
  `adb install -r homora-watch-<version>.apk`.

To update the phone, open Homora and use **Download and update** on the notice, or install the newer file over the
current app yourself. The connection is kept. A tool that follows GitHub releases, such as Obtainium, can install new
versions too. Set its APK filter to `homora-phone-.*\.apk`: both files share the same app id and key, so Android accepts
the watch file on the phone, where the app closes at the first touch. The watch is still updated from a computer, with
`adb install -r`.

Android checks that the new file is signed with the same key as the app already installed, and refuses a file signed
with another key. The app does not replace that check. If you installed a build of your own, it is signed with your
key, not the project's, so neither an in-app update nor a release file will install over it: uninstall once, from the
phone and the watch, and connect again.

Once a day, while open, a phone app from a release asks GitHub for the latest release. When a newer one carries the
phone file, a notice on **Home** and under **Settings › About** offers **Download and update**. **Dismiss** hides
it on **Home** until the next version. **See the release** opens the release page, which is also the way to
install the file yourself.

The file is saved only in the app's private cache. When the release includes a SHA-256 digest, the app checks the file
before opening Android's installer and deletes it when the digest does not match. Android then asks you to confirm the
installation. The first time, it may refuse until you allow **Install unknown apps** for Homora; the notice opens that
setting. The request sends nothing about your server or services, but GitHub sees the phone's network address, as with
any visit. Builds of your own do not ask, and neither does the watch app.

## Connect

1. In Homora, open **Settings › Phone and watch**, name the device and select **Create token**. The token and its QR code are
   shown once. The code appears only when Homora is open over HTTPS.
2. In the phone app, tap **Scan QR code** and point at the screen. Without the code, type the server address, paste the
   token and select **Connect**.
3. With the watch paired and its app installed, the phone sends the connection by itself. **Send to watch** sends it
   again. You can also type both values on the watch.

The phone app has these sections at the bottom: **Home**, **Incidents**, **Hosts** (only when the server has a
source of them) and **Settings**. Settings has the servers, **Send to watch**, the theme, the widgets, the launcher
shortcuts, privacy, offline history, the notifications and the app version.

**Disconnect** on the phone erases the connection, the offline history, your favorites, widget choices and shortcuts and
the notifications from the phone, and the connection from the watch; a watch out of reach receives it when it reconnects
to the phone. To cut access of a
lost device, revoke its token in **Settings › Phone and watch**.

The QR code holds the server address and the token, so treat it like the token. The scanner is provided by Google Play
services: the app asks for no camera permission, and the first use may need a moment while the scanner is downloaded.

## Review agent proposals on the phone

The phone can review individual service creation, editing and deletion proposals. It shows the
current and proposed fields, the author and deadline, and asks for confirmation before approving
or rejecting. Deleting a service also deletes its monitoring history and links. Proposals with
addresses containing credentials, a query or a fragment, batches, identity changes and other kinds
must be reviewed on the web. A stale, expired or already decided proposal cannot be applied. After
an uncertain result, refresh the proposal before deciding again.

First connect the phone with its ordinary device token. In the web interface open **Settings › Phone and watch** over HTTPS, choose that device under **Phone proposal review**, and confirm the grant.
The separate review token appears once, as a QR code and as text. On the phone, open **Settings ›
Proposal review**, scan the code or type the token. The phone checks that the token belongs to its
selected server and device before saving it in secure storage. The token is never sent to the
watch. The device status token remains read-only, including when shared with a watch.

Anyone holding a review token can decide supported proposals. A screen lock does not replace server
authorization. Revoke review access in web settings if a phone or token is lost. The phone can also
revoke and forget its review credential while connected. Removing or replacing a paired server first
requires the server to confirm revocation; if it cannot be reached, reconnect or revoke access on
the web. An older server has no phone review capability, and an older phone continues to use the
read-only status routes.

Under **Settings › Notifications**, turn on **New proposals** separately from service alerts and
allow Android notifications. The first successful check records existing pending proposals without
announcing them. Later checks announce new valid proposals with generic text and only opaque IDs in
the notification. Android schedules checks at intervals of at least 15 minutes and may delay them;
delivery is not immediate or exactly once. A tap reloads the proposal before a decision. If it came
from a different server, choose that server yourself first. The remembered IDs are local to each
pairing; turning the option off and on starts a new baseline. A failed check does not advance it.
Reinstallation loses the local baseline and credentials.

Portable configuration exports do not contain review credentials. A full database backup contains
their hashes: restoring an older backup can restore access revoked since that backup. Review and
revoke affected credentials after a restore.

## More than one server

Under **Settings › Servers**, **Add server** connects another Homora, up to five, in the same ways as the first. Tap a
server to use it, and give it a name in the field below; otherwise it is called by its address. The app, the widgets,
the notifications and the watch all follow the server **in use**: there is no separate choice for the widgets or the
watch.

Each server keeps its own token, favorites, widget choices and shortcuts on the phone; returning to it brings them back.
Switching removes the notifications shown, takes a new starting point for the next ones and deletes the offline history
of the server you left. A widget never set up for the new server shows all services, and the one-service widget asks for a
choice. Only the server in use is
checked. The watch's own favorites start again when it receives another server. **Remove this server** erases the one in
use and moves to the next. Adding a stored address again with **another token** counts as a new server: its favorites,
widget choices and shortcuts start over.

## Services on the phone

The **Home** section opens with a summary: a lit window for each service that is online, an empty crossed-out one
for each offline service, an amber one for each slow service and a dashed one when the state is unknown. Below it come
the services that need attention, the most serious first, and your favorites as large icons. Then all the services
follow, in the same groups as the web, as a list; the button beside the filters switches to cards in a grid and back,
and the phone remembers the choice. The **Incidents** tab shows how many services are offline.

- **Open a service:** tap the arrow on its line or card. It opens in the phone's browser, using the address of the card, which
  the phone must be able to reach (for a local address, from your home network or a VPN). Only `http` and `https`
  addresses open.
- **Find:** search by name, or filter by **Needs attention** (offline, unknown, in maintenance or degraded) and
  **Favorites**.
- **Details:** tap a service to see availability, latency and the latest outages over 24 hours, 7 days or 30 days, its
  other addresses and a button that opens it. Periods without checks show as without data, never as healthy.
- **Favorites:** tap the star in the details of a service. Until you change one, the favorites are the services
  pinned in the web. They stay on this phone and change nothing on the server.
- **Icons:** logos and built-in icons come with the app, and emoji and text are drawn as they are. An image address
  is loaded only when it is on your Homora server; otherwise the first letter is shown, so that no other site learns
  what you run. Icons [uploaded to Homora](appearance.md#icon-library) are not sent; their first letter is shown.

With an older Homora server the phone shows names and state only; with one that sends cards but not history, the
details say that the server needs an update.

A very large installation can have more services than a device accepts in one answer (about 1 MB). The server then
sends the services needing attention first, as many as fit, and says the list is partial. The phone and the watch show
"Showing N of M services", and the summary keeps counting all of them. The rest is on the web.

## Hosts and containers on the phone

A **Hosts** section appears when the server has a [Proxmox connection](integrations-and-widgets.md) or
[Docker container state](docker-discovery.md#container-state) turned on. It shows processor, memory and disk of each
host, marking use of 90% or more, and the containers and machines that need attention: Docker containers that are
unhealthy, restarting or dead, and a stopped virtual machine or LXC container that a card says it runs on. A source that
cannot be read or is outdated is named, and nothing is assumed about it. Nothing can be started, stopped or restarted.

## Services on the watch

The watch opens with a ring around the count of services online: a thick segment for each service that is online
(amber when slow), a thin one for each offline or in maintenance, and a dashed one when the state is unknown. The list
starts with **Attention**: offline services first, then slow ones, then those without a state. Then come your
favorites and the groups of the web; a service in maintenance stays in its group. Tap a service to see its state, latency and the
availability of the last 24 hours. **Open on phone** shows the same service in Homora on the connected phone; the phone
must have the app, and only the number of the service and an identifier of the connection are sent. **Add to favorites** changes only the watch: until you
change one there, the favorites are the services pinned in the web. Swipe right to return to the list.

## Network summary

If you mark probes as [connectivity references](services-and-monitoring.md#when-homora-itself-is-offline), the phone, a widget and a watch tile show
whether they answer, added up as **External** (a public address) and **Local** (an address of your network):

| State         | Meaning                                                                                  |
| ------------- | ---------------------------------------------------------------------------------------- |
| Answering     | Every reference not in maintenance answers                                               |
| Attention     | Some fail or answer slowly                                                               |
| Not answering | Every reference of that kind fails                                                       |
| Maintenance   | They are all in a maintenance window                                                     |
| Unknown       | A current answer is missing and none is known to fail; **Old check** when one is overdue |

The device receives how many references there are, how many answer and when they were checked: no probe name, address,
IP or MAC, and nothing of the inventory or of network clients. There is therefore nothing for discreet mode to hide.
One failing reference does not prove your provider is down.

- **Phone:** **Home** shows the summary once a reference is marked; touch it for the detail, with the time of the last
  check and since when a kind has not answered. A saved answer is shown as **Old data**, without how many answer.
- **Widget:** add **Homora network**. It opens the detail, shows no state once its data is more than an hour old or the
  server cannot be reached, and has nothing to configure.
- **Watch:** add the **Homora network** tile. It shows no state with data older than 20 minutes or after a failed read.
  Touch it, or **Network** in the watch app, for the detail, which also leaves the count out of a saved answer.

A server without this summary leaves the phone's **Home** as before; the widget, the tile and the detail ask you to
update the server. Apps from before the summary keep working with a newer server and ignore it.

## Incidents and maintenance

The **Incidents** section shows open outages first, maintenance in progress and scheduled, and the finished outages of
the last 30 days by day (up to 100). Tap an entry to open the service. When the server cannot be reached, the section
says so instead of showing an empty list. Scheduling and ending maintenance stay in the web.

## Notifications on the phone

Under **Settings › Notifications** choose **All services** or **Favorites only**, and allow notifications when Android
asks. They are off until you do. The phone then notifies when a service goes offline and when it comes back; touching
the notification opens the service. More than four changes at once arrive as one notification.

The phone only knows what its background check finds. Android allows that check about every 15 minutes and may delay it
much longer to save battery, and a short outage between two checks goes unnoticed. Do not rely on it for urgent alerts:
for those, use the server [notification channels](notifications-and-status-page.md), such as ntfy or Telegram.

Nothing is notified for what was already offline when you turned notifications on, for what you saw with the app open,
for slow or unknown states, or for services in maintenance. A watch paired with the phone usually shows the same
notifications, according to its own notification settings. They contain service names, which Android may show on the
lock screen according to your settings.

## Theme

Under **Settings › Appearance** the phone app can follow the **System** theme or stay **Light** or **Dark**. The widgets
use the same choice. With **System**, a widget may keep the previous colors until its next refresh. The watch app is
always dark.

## Widgets

Long-press the phone's home screen, open Widgets, choose Homora and pick one:

| Widget        | Shows                                             |
| ------------- | ------------------------------------------------- |
| Services list | A list of services with their state               |
| Summary       | How many are online and which one needs attention |
| Compact       | The count in a single cell                        |
| One service   | The state of one service                          |
| Network       | The [network summary](#network-summary)           |

Each placed widget, except **Network**, has its own choice: **all services**, **favorites**, **one group** or **chosen services**, and for
**One service**, which one. Choose it when adding the widget, later from the widget's long-press menu where the launcher
offers it, or under **Settings › Widgets**. Hold a widget to resize it; smaller sizes show less.

The refresh button asks the server again without opening the app; Android may delay it, mostly before Android 12. A tap
on a service opens its details, and a tap elsewhere opens the app. When the server cannot be reached, a widget says so
with the time of its last data instead of showing old numbers as current ones. Widgets placed by an earlier version stay
where they are and keep the choice they used to share.

## Shortcuts

Long-press the Homora icon to open **Favorites**, **Incidents** or a service directly. Under **Settings › Launcher
shortcuts** choose and order them, or add one to the home screen. Each server has its own set. The first four are
published, and some launchers show fewer. A shortcut pinned to the home screen is disabled while its server is not in
use, or once its service is gone.

## Privacy

**Settings › Privacy › Discreet mode** replaces the names of services and groups with numbers on widgets, launcher
shortcuts, notifications and the watch face and tile. State and counts stay. Screens you open in the app keep the names.
The watch app also has **Hide names on the watch face**, for a watch used on its own; names stay hidden while either the
phone or the watch asks for it. A notification already on screen is removed when you turn the mode on.

## Offline history

So that you can still look when the server is out of reach, the phone keeps the last status, the incident timeline and
the availability (24 hours and 7 days) **of the services you opened**. Nothing is downloaded just to fill it.

- Only for the server in use, for **at most 7 days** and at most **1 MB**; the oldest details and incidents go first.
  The 30-day period is not saved.
- Saved data is shown with the time it was read, marked as how things were then, and never raises a notification.
- It is deleted when you switch or remove a server, when the token is refused, and with **Clear saved history**.
  **Do not keep** under **Settings › Offline history** deletes it and stops saving.

It is stored in the app's private files, excluded from Android backup, without the token. An uninstall removes it.

## Watch tile and complications

- **Tile:** on the watch, add a tile and choose Homora. Under the number of services online it names the main problem
  and since when, and counts the others offline.
- **Complications:** edit the watch face, pick a slot and choose one of Homora's. The watch face decides which slots and
  shapes exist, and may cut long text.

| Complication     | Shows                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------- |
| Services offline | The number offline and, where there is room, the main problem                                 |
| Services online  | Online out of all; the longer form also counts unknown and maintenance                        |
| Slow services    | How many answer slowly; a dash when that is not known, for example with an older server       |
| Favorite service | The state of the favorite you chose for that slot: up, slow, down, ? (unknown) or maintenance |

For **Favorite service**, choose the favorite when adding it; two slots can follow two services. If the server stops
listing it, or the watch moves to a server without a choice, the slot asks you to choose again and never shows another
service in its place. Tapping a complication opens the app, on the service for a favorite.

The main problem is a service offline before a slow one, a favorite of the watch before the others, and then the longest
outage. Services in maintenance are never named.

## How fresh is the data

The apps refresh every 30 seconds while open. The phone shows saved data with its time when the server cannot be
reached. Widgets are refreshed about every 15 minutes in the background, and Android may delay that to save battery, so
each widget shows the time of its data. The tile and the complications ask the server when the system redraws them, about
every 15 minutes at most, and show no numbers older than 20 minutes: they show a dash instead, which is not an outage.
For immediate alerts, use the server [notification channels](notifications-and-status-page.md).

## Problems

| Message                       | What to check                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------- |
| The server refused this token | The token was revoked or copied incompletely. Create another one.                           |
| Could not reach the server    | Address, network or VPN, and certificate. Open the address in the phone's browser.          |
| Only Home loads               | A proxy that asks for a login lets only some paths through. See below.                      |
| Unexpected answer             | The address points somewhere else, or the server is older than the app.                     |
| Send to watch fails           | Watch paired and connected, watch app installed, both from the same release or signing key. |

Behind a proxy that asks for its own login, such as Cloudflare Access, let every path under `/api/device/` through,
not only `/api/device/status`: incidents, hosts and service details use their own paths. The app refuses a redirect to
a login page, so that the token never travels elsewhere, and reports that it could not reach the server. Homora still
requires the device token on these paths. Do not open the whole of `/api/`, which serves the web session. To check,
request each path without a token: Homora answers 401, while a redirect or another code comes from the proxy.

```sh
for p in status incidents hosts; do curl -s -o /dev/null -w "$p %{http_code}\n" "https://homora.example.com/api/device/$p"; done
```

To build and install the apps, follow
[`clients/README.md`](https://github.com/JhonatanMedeiros/homora/blob/main/clients/README.md).
