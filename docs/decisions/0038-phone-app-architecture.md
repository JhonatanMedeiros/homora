# ADR 0038: Architecture of the phone app

**Status:** Accepted. What it says about widgets and the stored answer is replaced by
[ADR 0060](0060-native-home-screen-surfaces.md).

## Context

The phone app of [ADR 0034](0034-device-apps.md) was one screen and a few files. It is going to show cards, details,
incidents and notifications, which widgets and notifications must be able to open, and it now receives service
addresses ([ADR 0037](0037-device-contract.md)). The web app follows the system theme or a choice; the phone was dark
only.

## Decision

- **Folders by responsibility** in `clients/mobile/src`: `app/` holds only routes, `features/` the screens and logic of
  each subject, `data/` what is asked and stored, `ui/` the theme and shared components, `i18n/` the two languages.
- **`expo-router`** for navigation, with bottom tabs for the sections that exist. The connection screen and the tabs are
  guarded by whether a connection is stored. A deep link may carry identifiers only; the connection screen takes no
  parameters, so no link can fill in an address or a token.
- **One data layer.** Screens, widgets and the background task ask the server through the same function, which discards an
  answer that arrives after a disconnect or a change of connection. React state and context are enough; there is no state
  library.
- **The last answer is stored** in the app's private files, excluded from Android backup, with the address of its server.
  It is shown with its time while a new one is missing, and erased on disconnect and when the token is refused. It holds
  names, state and service addresses, never the token, which stays in the Android Keystore-backed store.
- **Favorites belong to the phone.** They are stored as service ids with the address of their server, start from the web
  pins and are never sent back.
- **Icons travel inside the app.** Brand logos are bundled assets drawn with `expo-image`; `lucide:name` icons are
  generated data drawn with `react-native-svg`. An image address is requested only from the connected server.
- **Connections are stored as a list** of up to five, the first one in use, each with an optional name. The single
  object stored by 0.8 is read as a list of one. The app, widgets, notifications and watch follow the one in use: one
  choice to understand, and one background check. Changing it drops the stored answer and notifications; favorites are
  kept by server.
- **A theme provider** supplies the shared design tokens ([ADR 0035](0035-cross-platform-design.md)). The choice is
  system, light or dark and applies to native dialogs. Widgets receive both palettes and the choice, because their layout
  runs outside the app; with "system" they follow the home screen when they are next drawn.
- **A widget tap opens the app through a patch of `expo-widgets`** (`patches/`). On Android, 58.0 offers only a button
  that redraws the widget. The patch adds one case: a button whose target starts with `open:` starts this app, and only
  this app, at that link. Rows link to their service and the rest of the widget to the app. The tap starts the app's
  screens over: a link delivered to screens whose process Android had ended was lost.
- **One widget choice per phone.** All, favorites or one group, chosen in Settings, applies to every widget:
  `expo-widgets` offers no configuration per placed widget on Android.
- **Notifications are local and off until chosen.** The background check compares the services that are down with those
  it saw before, stored as ids with the address of their server. The first look, unknown states and maintenance are not
  news, and neither is what the person saw with the app open. A notification carries only the id of a service.
  `expo-notifications` brings the Firebase messaging library, which nothing configures or uses; the permissions it adds
  for push, launcher badges and install referrer are blocked.
- **WorkManager 2.11.2 or newer** is required by a config plugin. With the 2.10 that `expo-background-task` asks for,
  Android 15 ran the check of a living process while its network was blocked, and it failed to reach the server.
- **Release builds look for a newer version** once a day, asking the GitHub API for the latest release of the project,
  directly and without credentials. Asking the server instead would tie the notice to a server update. Only a final
  release whose phone file is served from this repository's GitHub downloads counts. The app saves that file in its
  private cache, checks the SHA-256 digest when GitHub sends one, and hands it to the Android package installer. The
  watch app does not.
- **Logic stays in pure modules** tested with Node, without a device.

## Consequences

- The app depends on `expo-router`, `react-native-screens`, `react-native-svg` for icons, `expo-file-system`, `expo-image`,
  `expo-notifications` and `expo-system-ui`.
- A widget following the system theme may keep the previous colors until its next refresh.
- Choosing a theme, favorites or what widgets show asks the server again, so widgets never redraw old numbers as
  current.
- Updating `expo-widgets` requires checking the patch, and dropping it when the library can open links.
- Widgets have no refresh button of their own: nothing runs the app from a widget tap without opening it. Opening the
  app refreshes them.
