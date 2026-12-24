# ADR 0034: Phone and watch apps read status with device tokens

**Status:** Accepted

The separate phone review credential and the limited exception to read-only behavior are described
in [ADR 0072](0072-phone-proposal-review.md). Device status tokens and the watch remain read-only.

## Context

People want to check from an Android phone and a Wear OS watch whether their services are up. The web session is made
for a browser, agent tokens serve the MCP boundary and can read far more than a status, and the public status page shows
only what was chosen to be public. A native app had been left out of the first product scope.

## Decision

- **A third credential, with one use.** A person creates a device token under Settings › Phone and watch. It is shown once, only
  its SHA-256 hash is stored, it can be revoked at any time, and at most 20 exist.
- **Listed read routes only.** The token opens the paths named in the device contract. `GET /api/device/status` answers
  with service names, state, maintenance, last check, start of the open incident, latency, degraded state, groups,
  favorites, icons, and the card address and extra links of each service. `GET /api/device/services/:id` adds the
  availability and latency of one service over 24 hours, 7 days or 30 days, and when its latest incidents started and
  ended. `GET /api/device/incidents` lists, with service names, up to 100 outages of the last 30 days and up to 50
  maintenance windows open or scheduled, without their notes. `GET /api/device/hosts` is described in
  [ADR 0040](0040-hosts-on-the-phone.md). No route carries check addresses, check settings, failure
  details, descriptions or credentials; addresses are limited to `http` and `https` with any user and password removed.
  Routes are rate limited. The web session does not open them.
- **Addresses for every token.** The apps exist to see and open services, so there is no per-device permission, and
  tokens created before addresses were added receive them too (decided on 2026-11-30; until then the status carried no
  address). Release notes and the user guide say that a leaked token reveals the addresses.
- **Pairing by QR code.** The page that shows a new token also shows it as a QR code with the server address, only when
  opened over HTTPS. The content is versioned and is not a link, so a camera app cannot open it and no other app can
  claim it. The phone reads it with the Google Play services code scanner, which needs no camera permission in the app;
  phones without those services type the values.
- **Read only.** The apps cannot acknowledge, mute or change anything. Actions would need their own permission and a new
  decision.
- **Opening on the phone.** The watch asks the connected phone to open a link of the phone app that carries only the
  id of a service. It sends no address and no token, and changes nothing.
- **HTTPS only.** Both apps refuse plain HTTP, except development builds reaching the local host. This does not make
  Homora safe to expose: the person remains responsible for a supported [deployment](../user-guide/deployment.md).
- **Two apps.** The phone app uses Expo and React Native, including its home screen widgets. The watch app is native
  Kotlin (Compose for Wear OS, a tile and a complication), because React Native does not officially support Wear OS and
  tiles and complications are native surfaces. Both have the application id `dev.homora.app` and the same signing key,
  which the Wearable Data Layer requires to pass the connection from the phone to the watch. The watch also accepts it
  typed, and then reaches the server on its own.
- **Build boundaries.** The phone lives in the pnpm workspace and shares its lockfile; the watch uses Gradle
  independently. Both APKs have separate build steps and CI jobs. The status contract is shared as described in [ADR
  0037](0037-device-contract.md).
- **Freshness is bounded and visible.** Android decides when background work runs. Widgets are refreshed about every 15
  minutes or when the app is open, and show the time of their data. The tile and the complication show no numbers older
  than 20 minutes.

## Consequences

- A lost phone or watch is handled by revoking its token. A phone and its watch may share one token.
- A leaked token shows what runs and where. Reaching those addresses still depends on the network and on each service's
  own authentication.
- Building the apps needs a JDK and the Android SDK; the repository's `pnpm check` does not build or test them.
- There is no store distribution. Releases attach APKs signed with a project key, which a separate job applies after the
  build, so the key never reaches build tools or their dependencies. People can still build the apps themselves.
- Instant alerts stay with the existing notification channels; the server pushes nothing to the apps. The phone app can
  notify, if the person turns it on, what its background check finds, so those notifications may be late.
