# Screenshots

The images in this folder are used by the [README](../../README.md) and the [user guide](../user-guide/README.md).
The same script also writes the documentation site's social preview, `docs/public/og.png`.

## What they show

Every screenshot comes from a **demo installation filled with synthetic data**, the development seed plus what
`e2e/screenshots/demo.ts` adds: invented services, mock servers that answer with a chosen status code and latency, a
mock Proxmox connection, an agent with pending proposals, a small rack, scheduled jobs and runbooks. `demo-network.ts`
adds the home network: stand-in Omada and OpenWrt sources, invented devices and a floor plan. Addresses are examples
(`192.168.10.x`, `*.home.example`). The administrator "Alex Rivera" and the status page title are fictional. No real service, account or
credential appears. Treat the numbers as an illustration, not a benchmark.

Some of the history is generated for illustration, because a fresh installation has none: the 14 days of check results
and the 90-day hourly counts behind the uptime figures, heatmaps and incident log, and the past traffic and events of the
network.

## Conventions

| Item     | Choice                                                                           |
| -------- | -------------------------------------------------------------------------------- |
| Viewport | Desktop 1440 × 900 (some pages 1440 × 1000); phone 390 × 844 at 2× pixel density |
| Theme    | Dark by default; `dashboard-light.png` shows the light theme                     |
| Language | English                                                                          |
| Format   | PNG, no browser chrome                                                           |
| Naming   | `kebab-case`, named after the screen, for example `service-detail.png`           |

## Files

| File                               | Screen                                                         |
| ---------------------------------- | -------------------------------------------------------------- |
| `dashboard-dark.png`               | Home summary, dark theme (hero image)                          |
| `summary-customize.png`            | Summary while being customized                                 |
| `dashboard-light.png`              | Services, light theme                                          |
| `dashboard-cards.png`              | Services with the Cards layout                                 |
| `dashboard-drawer.png`             | Details drawer of a failing service                            |
| `command-palette.png`              | Command palette filtering with `status:down`                   |
| `maintenance.png`                  | Maintenance view: open and scheduled windows                   |
| `service-detail.png`               | A service's uptime, latency and incidents                      |
| `service-form.png`                 | Service form, Appearance tab                                   |
| `service-form-monitoring.png`      | Service form, Monitoring tab                                   |
| `service-form-connections.png`     | Service form, Connections tab                                  |
| `organize-mode.png`                | Organize mode                                                  |
| `host-view.png`                    | Host view with a service that may be affected                  |
| `host-map.png`                     | Service map of nodes, guests and services                      |
| `host-map-problem.png`             | The map filtered to problems, with a failing service's details |
| `alert-center.png`                 | Alert center: open incidents                                   |
| `heartbeats.png`                   | Heartbeats of scheduled jobs                                   |
| `inventory.png`                    | Physical inventory records                                     |
| `inventory-rack.png`               | A rack and its equipment                                       |
| `knowledge.png`                    | Runbook library                                                |
| `theme-studio.png`                 | Theme Studio with its preview                                  |
| `network-overview.png`             | Network overview                                               |
| `network-guide.png`                | Network guide, at the equipment step                           |
| `network-devices.png`              | Network devices                                                |
| `network-topology.png`             | Physical topology, one access point collapsed                  |
| `network-traffic.png`              | A day of traffic of the internet interface                     |
| `network-wifi.png`                 | Wi-Fi by access point                                          |
| `network-events.png`               | Network events, presence only                                  |
| `network-house.png`                | Floor plan with the estimated signal                           |
| `integrations.png`                 | Integrations page                                              |
| `agents.png`                       | Agents page with a pending proposal                            |
| `proposal-review.png`              | A proposal's diff with Approve and Reject                      |
| `proposal-review-mobile.png`       | The same review on a phone                                     |
| `account.png`                      | Account page                                                   |
| `login.png`                        | Sign-in page                                                   |
| `public-status.png`                | Public status page (anonymous view)                            |
| `settings-appearance.png`          | Settings → Visual                                              |
| `settings-home.png`                | Settings → Pages                                               |
| `settings-alerts.png`              | Settings → Channels and defaults                               |
| `settings-backup.png`              | Settings → Export and import                                   |
| `tv-picker.png`                    | TV Mode: choosing a preset or profile                          |
| `tv-services.png`                  | TV Mode: services screen with the incident banner              |
| `tv-privacy.png`                   | TV Mode: privacy settings                                      |
| `mobile-dashboard.png`             | Home summary on phone                                          |
| `widgets-gallery-integrations.png` | Gallery of integration widgets                                 |
| `widgets-gallery-local.png`        | Gallery of page widgets that need no connection                |
| `widgets-gallery-monitoring.png`   | Gallery of monitoring widgets                                  |
| `widgets/<name>.png`               | The widgets the widget gallery page shows on their own         |
| `tools/catalog.png`                | Tools catalog, dark theme                                      |

## How to refresh them

When the interface changes, retake the affected screens so the documentation does not drift. On Linux, with Docker
and the Playwright Chromium installed (`bun run --bun playwright install chromium --only-shell`):

```sh
bun run build
e2e/screenshots/run.sh                        # everything, a few minutes
e2e/screenshots/run.sh dashboard host-map     # only the names that contain one of these
```

The script runs Homora and the browser in a container with **no network**, so nothing real can be reached, the demo
services get an example address and your own `data/` directory and running servers are left alone. It borrows the
host's `/usr`, Node and browser; `HOMORA_SHOTS_IMAGE` picks the base image (any local Debian or Ubuntu based one).

Name filters: `widgets` retakes the widget images and galleries, `og` the social preview, which uses the current
`dashboard-dark.png`.

Look at every image before committing it: the script fails when a screen cannot be reached, not when a widget shows
an error. Keep each image small, ideally under 250 KB.

## The widget images

Each integration gets a connection with a fictional `*.home.example` address and placeholder credentials, and the
browser answers its data request with a hand-written example, so no real service is contacted. The news feed, public
IP, weather and domain answers are replaced the same way (`203.0.113.42` is reserved for documentation). Widgets are
placed on one demo page per kind; only those the guide shows on their own are saved, and the rest feed the galleries.
