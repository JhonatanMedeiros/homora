# Phone and watch apps

Homora has two small Android apps that answer one question: are my services up? They are **read only**, and you build and
install them yourself; they are not in any store.

| App                        | Shows                                                                              |
| -------------------------- | ---------------------------------------------------------------------------------- |
| Phone (Android)            | Service list with state, and three home screen widgets (list, summary and compact) |
| Watch (Wear OS 3 or newer) | Service list, a tile and a watch face complication                                 |

## Before you start

- A Homora version that has **Settings › Devices**.
- An **HTTPS** address of your server that the phone and the watch can reach, with a certificate Android already trusts.
  Plain HTTP and self-signed certificates are refused. See [deployment](deployment.md); a reachable address does not by
  itself make an installation safe to expose.

## Connect

1. In Homora, open **Settings › Devices**, name the device and select **Create token**. The token and its QR code are
   shown once. The code appears only when Homora is open over HTTPS.
2. In the phone app, tap **Scan QR code** and point at the screen. Without the code, type the server address, paste the
   token and select **Connect**.
3. With the watch paired and its app installed, the phone sends the connection by itself. **Send to watch** sends it
   again. You can also type both values on the watch.

**Disconnect** on the phone erases the connection from the phone and the watch; a watch out of reach receives it when it
reconnects to the phone. To cut access of a lost device, revoke its
token in **Settings › Devices**.

The QR code holds the server address and the token, so treat it like the token. The scanner is provided by Google Play
services: the app asks for no camera permission, and the first use may need a moment while the scanner is downloaded.

## Add the widgets, tile and complication

- **Widgets:** long-press the phone's home screen, open Widgets and choose Homora. The compact one fits a
  single cell; hold a placed widget to resize it. Smaller sizes show less.
- **Tile:** on the watch, add a tile and choose Homora.
- **Complication:** edit the watch face, pick a slot and choose **Services offline**. The watch face decides which slots
  and shapes exist.

## How fresh is the data

The apps refresh every 30 seconds while open. Widgets are refreshed about every 15 minutes in the background, and Android
may delay that to save battery, so each widget shows the time of its data. The tile and the complication ask the server
when the system redraws them and show no numbers older than 20 minutes. For immediate alerts, use
[notifications](notifications-and-status-page.md).

## Problems

| Message                       | What to check                                                                          |
| ----------------------------- | -------------------------------------------------------------------------------------- |
| The server refused this token | The token was revoked or copied incompletely. Create another one.                      |
| Could not reach the server    | Address, network or VPN, and certificate. Open the address in the phone's browser.     |
| Unexpected answer             | The address points somewhere else, or the server is older than the app.                |
| Send to watch fails           | Watch paired and connected, watch app installed, both built with the same signing key. |

To build and install the apps, follow
[`clients/README.md`](https://github.com/JhonatanMedeiros/homora/blob/main/clients/README.md).
