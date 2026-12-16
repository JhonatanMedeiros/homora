# ADR 0059: Native home-screen and watch face surfaces in the device apps

**Status:** Accepted

## Context

Mobile Evolution ([#415](https://github.com/JhonatanMedeiros/homora/issues/415)) asks for widgets that are configured one
by one, refreshed in place at every size, and safe for more than one server. [ADR 0038](0038-phone-app-architecture.md)
drew the widgets with `expo-widgets`.

The first stage was a proof of concept on the installed SDK (`expo-widgets` 58.0.30, checked in its sources and on an
Android emulator with two instances of the same widget):

- the layout is not told which placed widget it is drawing;
- there is one set of properties per widget name, shared by every instance;
- the configuration map given to the layout is empty on Android, and there is no setup activity;
- a tap can only redraw, so opening a link already needed a patch of ours.

Two placed instances rendered the same data, and nothing in the library's surface could make them differ.

## Decision

- **A local Kotlin module, `modules/home-screen`**, draws the widgets with `RemoteViews` and owns their setup screen.
  `expo-widgets` and its patch are removed.
- **The provider class names of the earlier widgets are kept**, so placed widgets survive an update in place, keep their
  position and receive the choice the widgets used to share.
- **A pairing has its own identity**, a random id stored beside the connection. A server address with another token is
  another pairing. Choices, snapshots and links are tied to the pairing, never to the address, so a group or service id
  is never read against another server.
- **Each placed widget has its own choice** by pairing: everything, favorites, one group, chosen services, or the one
  service of the single-service widget.
- **Native code never talks to the server.** The app hands it a snapshot without address or token. The refresh button
  enqueues unique work that runs the background task the app already registers, so there is one reader and one schedule.
- **What a widget says is decided in pure Kotlin**, tested on the JVM; the renderer only draws it. Numbers are shown only
  while they are current.
- **Launcher shortcuts** are chosen and ordered in the app, by pairing, starting with favorites and incidents. Their ids
  and links name the pairing. At most four are published. A pinned copy that no longer applies loses its name and is
  disabled. A service the server stops listing leaves the choice, so a later service with the same id cannot take its
  place.
- **Links start the app's screens over.** A link delivered to a task whose process Android had ended was lost, for
  widgets and shortcuts alike.
- **Offline history replaces the single stored answer** of [ADR 0038](0038-phone-app-architecture.md). One file of the
  app, excluded from backup, holds the last status, the incident timeline and the 24-hour and 7-day detail of the
  services the person opened, for the pairing in use only. Nothing is fetched just to fill it. Anything older than seven
  days is dropped on read, on write and at start-up, and the file is at most 1 MiB, giving up the oldest detail and
  incidents before the status. The 30-day range is not kept, because it reaches further back than what may be stored.
- **History is removed** on a switch, a removal, a refused token and on request, and keeping it can be turned off. Saved
  data is shown with the time it was read and never raises a notification.
- **Discreet mode** is one preference of the phone that replaces names with numbers on the surfaces seen without opening
  the app.

- **The watch face has four complications**: services offline (the earlier provider, under its class name), services
  online, slow services and one favorite. They share the watch's cached read, one request at a time. A number is shown
  only from a current answer, and the slow count only when the server reports slowness for every service.
- **A favorite is chosen for each watch face slot** and kept by pairing. The phone sends its id of the pairing with the
  connection, so a choice returns with its server; a connection typed on the watch gets an id of its own, forgotten with
  it. A service no longer listed asks for a new choice.
- **Names are hidden on the watch when either side asks.** The phone sends its discreet mode apart from the connection,
  and the watch has its own switch, so neither can reveal what the other hid.

## Consequences

- The app owns Android layouts, a setup activity and their strings in two languages, which `expo-widgets` generated
  before.
- Widgets have no scheduled update of their own; they change when the app reads the server or the button is pressed.
  Staleness is judged when a widget is drawn, so an untouched widget keeps its last drawing and its time until then.
- Before Android 12, a tap on refresh is ordinary work and may be delayed by the system.
- Replacing a token resets the favorites and widget choices of that server.
- The module depends on how Expo registers the background task, to run it. An SDK upgrade has to check the refresh
  button.
- A phone app older than these sends no pairing id; the watch then makes one, and choices do not return after a change
  of server.
- A connection typed on the watch has no phone pairing, so "Open on phone" reads the service id against the server the
  phone is using, as before.
- iOS has no widgets yet.
