# Phone and watch apps

Homora has two small Android apps that answer one question: are my services up? They are **read only** and are not in
any store: you install their APK files yourself.

| App                        | Shows                                                               |
| -------------------------- | ------------------------------------------------------------------- |
| Phone (Android)            | Service cards that open each service, and three home screen widgets |
| Watch (Wear OS 3 or newer) | Service list, a tile and a watch face complication                  |

## Before you start

- A Homora version that has **Settings › Devices**.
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

Every token receives this, including those created before addresses were added. Whoever has a token learns what you run
and where: if a phone or watch is lost, revoke its token in **Settings › Devices**. The watch app shows names, state,
latency and availability, and no addresses.

## Install

A [release](https://github.com/JhonatanMedeiros/homora/releases) may include two files, `homora-phone-<version>.apk`
(64-bit ARM phones) and `homora-watch-<version>.apk`. Releases without them can be installed by
[building the apps](https://github.com/JhonatanMedeiros/homora/blob/main/clients/README.md).

- **Phone:** download the phone file on the phone, open it and allow the installation when Android asks.
- **Watch:** enable wireless debugging on the watch and install the watch file from a computer with
  `adb install -r homora-watch-<version>.apk`.

To update, install the newer file over the current app; the connection is kept. A tool that follows GitHub releases,
such as Obtainium, can tell you about new versions. Android refuses an update signed with another key: if you installed
a build of your own, uninstall it once, from the phone and the watch, and connect again.

Once a day, while open, a phone app from a release asks GitHub for the latest release. When a newer one carries the
phone file, a notice on **Services** and under **Settings › About** links to its page; **Dismiss** hides it on
**Services** until the next version. The app downloads and installs nothing. The request sends nothing about your server
or services, but GitHub sees the phone's network address, as with any visit. Builds of your own do not ask, and neither
does the watch app.

## Connect

1. In Homora, open **Settings › Devices**, name the device and select **Create token**. The token and its QR code are
   shown once. The code appears only when Homora is open over HTTPS.
2. In the phone app, tap **Scan QR code** and point at the screen. Without the code, type the server address, paste the
   token and select **Connect**.
3. With the watch paired and its app installed, the phone sends the connection by itself. **Send to watch** sends it
   again. You can also type both values on the watch.

The phone app has these sections at the bottom: **Services**, **Incidents**, **Hosts** (only when the server has a
source of them) and **Settings**. Settings has the servers, **Send to watch**, the theme, the widgets, the notifications
and the app version.

**Disconnect** on the phone erases the connection, the last answer, your favorites and the notifications from the phone
and the connection from the watch; a watch out of reach receives it when it reconnects to the phone. To cut access of a
lost device, revoke its token in **Settings › Devices**.

The QR code holds the server address and the token, so treat it like the token. The scanner is provided by Google Play
services: the app asks for no camera permission, and the first use may need a moment while the scanner is downloaded.

## More than one server

Under **Settings › Servers**, **Add server** connects another Homora, up to five, in the same ways as the first. Tap a
server to use it, and give it a name in the field below; otherwise it is called by its address. The app, the widgets,
the notifications and the watch all follow the server **in use**: there is no separate choice for the widgets or the
watch.

Each server keeps its own token and your favorites on the phone. Switching removes the notifications shown, takes a new
starting point for the next ones and, if the widgets showed a group, shows all services. Only the server in use is
checked. The watch's own favorites start again when it receives another server. **Remove this server** erases the one in
use and moves to the next.

## Services on the phone

The **Services** section shows a summary and a card for each service, in the same groups as the web.

- **Open a service:** tap the arrow on its card. It opens in the phone's browser, using the address of the card, which
  the phone must be able to reach (for a local address, from your home network or a VPN). Only `http` and `https`
  addresses open.
- **Find:** search by name, or filter by **Needs attention** (offline, unknown, in maintenance or degraded) and
  **Favorites**.
- **Details:** tap a card to see availability, latency and the latest outages over 24 hours, 7 days or 30 days, its
  other addresses and a button that opens it. Periods without checks show as without data, never as healthy.
- **Favorites:** tap **Favorite** in the details of a service. Until you change one, the favorites are the services
  pinned in the web. They stay on this phone and change nothing on the server.
- **Icons:** logos and built-in icons come with the app, and emoji and text are drawn as they are. An image address
  is loaded only when it is on your Homora server; otherwise the first letter is shown, so that no other site learns
  what you run. Icons [uploaded to Homora](appearance.md#icon-library) are not sent; their first letter is shown.

With an older Homora server the phone shows names and state only; with one that sends cards but not history, the
details say that the server needs an update.

## Hosts and containers on the phone

A **Hosts** section appears when the server has a [Proxmox connection](integrations-and-widgets.md) or
[Docker container state](docker-discovery.md#container-state) turned on. It shows processor, memory and disk of each
host, marking use of 90% or more, and the containers and machines that need attention: Docker containers that are
unhealthy, restarting or dead, and a stopped virtual machine or LXC container that a card says it runs on. A source that
cannot be read or is outdated is named, and nothing is assumed about it. Nothing can be started, stopped or restarted.

## Services on the watch

The watch lists your favorites first, then the groups of the web. Tap a service to see its state, latency and the
availability of the last 24 hours. **Open on phone** shows the same service in Homora on the connected phone; the phone
must have the app, and only the number of the service is sent. **Add to favorites** changes only the watch: until you
change one there, the favorites are the services pinned in the web. Swipe right to return to the list.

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

## Use the widgets

Tap a service in the list widget to open its details; tap anywhere else on a widget to open the app, which also updates
the widgets. Under **Settings › Widgets** choose what they show: all services, your favorites or one group. The choice
applies to every widget on the phone. Widgets have no refresh button of their own.

## Add the widgets, tile and complication

- **Widgets:** long-press the phone's home screen, open Widgets and choose Homora. The compact one fits a
  single cell; hold a placed widget to resize it. Smaller sizes show less.
- **Tile:** on the watch, add a tile and choose Homora. Under the number of services online it names the main problem
  and since when, and counts the others offline.
- **Complication:** edit the watch face, pick a slot and choose **Services offline**. It shows the number offline and,
  where the shape has room, the name of the main problem; the watch face may cut a long name. The watch face decides
  which slots and shapes exist.

The main problem is a service offline before a slow one, a favorite of the watch before the others, and then the longest
outage. Services in maintenance are never named.

## How fresh is the data

The apps refresh every 30 seconds while open. The phone keeps the last answer and shows it, with its time, when the
server cannot be reached. Widgets are refreshed about every 15 minutes in the background, and Android
may delay that to save battery, so each widget shows the time of its data. The tile and the complication ask the server
when the system redraws them and show no numbers older than 20 minutes. For immediate alerts, use the server
[notification channels](notifications-and-status-page.md).

## Problems

| Message                       | What to check                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------- |
| The server refused this token | The token was revoked or copied incompletely. Create another one.                           |
| Could not reach the server    | Address, network or VPN, and certificate. Open the address in the phone's browser.          |
| Unexpected answer             | The address points somewhere else, or the server is older than the app.                     |
| Send to watch fails           | Watch paired and connected, watch app installed, both from the same release or signing key. |

To build and install the apps, follow
[`clients/README.md`](https://github.com/JhonatanMedeiros/homora/blob/main/clients/README.md).
