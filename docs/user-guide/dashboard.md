---
description: 'Navigation, the Home health summary, Services, Maintenance, pages, layouts, command palette, shortcuts and organize mode.'
---

# The dashboard

The palette button in the Summary header sets the color, tab icon, skyline and color intensity for the current page. The image button hides or restores its illustration. These settings stay in this browser and are not exported. Automatic colors follow the theme accent when customized. Renaming or moving a page preserves its appearance.

Homora has three views of your homelab:

| View            | Address        | What it is for                                                              |
| --------------- | -------------- | --------------------------------------------------------------------------- |
| **Summary**     | `/`            | The Home: what needs attention, how healthy everything is, and your pins.   |
| **Services**    | `/services`    | Your cards grouped into pages, with filters, layouts, the map and Organize. |
| **Maintenance** | `/maintenance` | Every window that is open or scheduled, and the way to schedule a new one.  |

![The dashboard in the dark theme](../screenshots/dashboard-dark.png)

## Getting around

On a computer or tablet, an icon **rail** on the left opens **Home**, **Services**, **Map**, **Probes**,
**Integrations**, **Agents**, **Activity**, **Tools** and **Settings**, with the theme button and your account menu at its end.
On a phone, **Tools** is in the **More** sheet.
Rest the pointer on an icon, or focus it, to read its name. The header shows **Summary**, **Services** and
**Maintenance** on those views (a path back on the others), the command palette, the health pill, the notification bell
and **New service**.

The account menu holds **Account**, **Toggle theme**, **What's new**, **GitHub**, the version and **Sign out**.

## The Summary

When nothing needs attention, the compact confirmation shows the most recent check among the items in scope, if available. Other items may have been checked earlier.

On wide screens, short scrollable widgets give unused rows back to the grid. **Customize** shows the saved sizes. Taller content can still scroll within that space.

The Summary is a grid of widgets. Every one can be moved, resized, removed and added back. Each page starts with a
ready-made arrangement of the Summary's own widgets:

| Widget                       | What it shows                                                                                                                                                                       |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Pinned**                   | Your pinned services, one click away, with their **Details**.                                                                                                                       |
| **Needs attention**          | The likely causes of what is offline, then what is slow. When nothing is wrong it says so, and it says **Nothing is reported offline** when some states are unknown or out of date. |
| **All services at a glance** | One small window per service; shape and color show the state.                                                                                                                       |
| **Hosts**                    | Each Proxmox node that runs some of your cards, with its state and counts.                                                                                                          |
| **Probes**                   | State and latency of each probe.                                                                                                                                                    |
| **Health figures**           | Average uptime, incidents, mean time to recover and certificates close to expiry.                                                                                                   |
| **Agent proposals**          | How many proposals wait for review.                                                                                                                                                 |
| **Services by state**        | Select a state to open Services filtered by it.                                                                                                                                     |
| **Availability target**      | The availability reached and the remaining error budget.                                                                                                                            |
| **Latency now**              | Slowest first, with each service's slow limit.                                                                                                                                      |
| **Upcoming maintenance**     | Open and scheduled windows.                                                                                                                                                         |
| **Your widgets**             | The other widgets of the page (clock, notes, integrations…), beside the latency and maintenance ones by default.                                                                    |

These eleven belong to the Summary. Press **Customize** and choose **Edit** on one to narrow it, name it or send it to
another page:

- **Pinned**, **Needs attention**, **All services at a glance**, **Hosts**, **Services by state**, **Latency now** and
  **Upcoming maintenance** can show only some groups or pages. With both chosen, a service must match both. Narrowed
  widgets leave probes out.
- **Probes** can show only some probes.
- **Health figures**, **Availability target** and **Agent proposals** always cover the whole installation.

With nothing checked, a widget shows everything. A narrowed widget writes its selection above its content. Names are
used, so after renaming or removing a group, page or probe, edit the widget; it never starts showing more than you
chose. Add a widget again to follow another part, such as one latency card per group.

**Hosts** and **Agent proposals** appear only when there is
something to show. A widget with nothing yet says what to do next. Until there is a first service, they stay out of the
way. Selecting a service opens its details in a drawer. Notices about out-of-date or unreadable data stay above the
grid.

### Customize the Summary

Press **Customize**. Nothing is saved until you press **Done**; **Cancel** discards the changes.

![The Summary while being customized](../screenshots/summary-customize.png)

- **Move** a widget by dragging it, or use **Move earlier** and **Move later** in its `⋯` menu.
- **Resize** by dragging the corner, or use **Wider**, **Narrower**, **Taller** and **Shorter** in the menu. The grid
  has 12 columns, each widget has a smallest size, and widgets never overlap; they flow in order and fill free places.
  **Pinned**, **Needs attention**, **Health figures** and **Services by state** also grow to show all their content;
  the others scroll when it does not fit.
- **Remove**, in a widget's `⋯` menu, deletes it from the page. When you removed one with settings of your own (a note, a
  feed, a connected widget), **Done** names it and asks before deleting.
- **Add widget** opens the gallery. The Summary's own widgets come first and say **On this page** when one is already
  there; you may add it again. A page holds up to 40 widgets, these included.
- **Edit**, in the menu of a widget that has options, saves as soon as you confirm its dialog; **Cancel** on the page
  does not undo it.
- **Restore default** returns to the ready-made arrangement and brings back the Summary widgets you removed. It keeps
  your other widgets.

Outside **Customize**, the `⋯` menu of your own widgets still edits, moves or removes them at once, after confirming a
removal.

Each page has its own arrangement, saved on the server and shared by your devices. Widgets added later, also by an
approved agent proposal, appear without editing it. If the arrangement was changed somewhere else while you were
editing, Homora says so: press **Done** again to replace it, or **Cancel** to see it.

**On a phone** the Summary is one column with its own order, which starts with what needs attention. **Customize** there
moves widgets up and down, edits, removes and adds them; sizes are set on a larger screen. Between 768 and 1023 px a widget takes half or
all of the width.

By default, the Summary starts with pins, state counts and what needs attention. Choose a count to open Services on the current page with only that filter. **All** clears the filters. On a phone, tap the state with the × to clear it. Services hides the pinned row while you filter.

## Network

![The Network overview](../screenshots/network-overview.png)

**Network**, in the sidebar (under **More** on a phone), gathers what Homora already knows about your
network.

### Setting up the network

![The Network guide, at the step that connects the equipment](../screenshots/network-guide.png)

The first time you open it, a guide of six steps sets the area up. Each step says what it is for, does the work right
there or takes you to the form, and most show an example of what you will see:

1. **Internet**: choose a public address, and Homora checks it by ping as a
   [connectivity reference](services-and-monitoring.md#when-homora-itself-is-offline). Nothing is checked before you
   press **Start checking**.
2. **Equipment**: say what you have. It lists what that source tells, what it does not and what you will need, and opens
   its connection form; saving brings you back to the guide. With **None of these**, you go on by hand.
3. **Devices**: allow a source to list individual devices, after the same consent as in
   [Devices](inventory.md#network-devices), or register one yourself.
4. **Names**: register the devices you recognize, so that the screens call them by name.
5. **Internet entry**: say which device receives the cable of your provider. It starts the
   [topology](inventory.md#topology).
6. **House plan**: draw the rooms.

A step is marked done when what it asks for exists, wherever you did it, so an installation that already has a network
starts further ahead. Every step can be skipped. **Hide** puts the guide away and **How to use**, at the top of the
page, brings it back. Both choices are kept on the server, for everyone who uses this Homora.

### Reading the overview

Until the first step is done, the overview shows only the guide and what is failing. The **Overview** works with no
integration and reads from the top:

- **One sentence** on what your
  [connectivity references](services-and-monitoring.md#when-homora-itself-is-offline) answer and whether a current
  reading says an access point is disconnected, then what needs attention, devices that do not answer named first, and
  the last speed test.
- **The path** internet → router → devices. The internet stop says what the references answer; the router stop names the
  record where you said the internet enters (in [Topology](inventory.md#topology)), or else the traffic source; the
  devices stop says how many are online. Each opens the screen behind it. Between the internet and the router, two bands
  as thick as the average of the last measured minute of the WAN interface, with its time. A dashed line means no
  reading, or a reading too old to be that of now. The stretch to the devices has no thickness, because nothing measures
  its total.
- **Internet in the last 24 h**: one mark per hour. Solid answered, **!** some checks failed, **×** none answered, and a
  dashed outline means nothing was checked.
- **Internet traffic** of the last 24 hours, when an OpenWrt connection records it: received above, sent below, one bar
  per interval. Shaded time was not measured, and the rates are also in a table. Without recorded traffic, the
  connectivity references and the speed test take this place. If the traffic sources cannot be read, the screen says
  so and offers to try again.
- **Most traffic in 24 h**, per source, when a source counts traffic per client: up to six tiles, each filled in
  proportion to the first. It includes local traffic.
- **Wi-Fi signal strength**: each client of a current reading that states its signal, placed from -90 to -30 dBm in
  steps of 5, with -70 or worse counted as weak. A column draws three and counts the rest; **Signal of each client** has
  them all in a table, with a link to each registered device. On a wide screen the drawings are links too.
- **What is failing now**, with its [likely cause](#failure-impact), and the **access points** with their clients
  and weak signals. As in **Wi-Fi**, **≥** marks a count from a partial reading, and **—** one the source could not
  make. Beside them, for an OpenWrt connection, the [router ports](inventory.md#network-devices) by name, with link
  and speed. The card says which permission is missing when the router does not allow the read.
- Below, the connectivity references grouped into local and external destinations, what each connection reports,
  and the incidents of the last 7 days. Incidents are all of Homora's, not only network ones.

A figure that no source reports shows as **—** or says why, never as zero. When a reading could not be refreshed,
the screen says it may be out of date.

An Omada connection adds client and equipment counts, an OpenWrt connection adds its interfaces and the bytes counted on
each, and a Speedtest Tracker connection adds the
last completed test result with the time it ran; the **Internet** tab shows its [history and medians](inventory.md#traffic). Each
source is read on its own, so one that fails does not hide the others. A speed test is not the traffic on your connection at this moment.

A MikroTik connection adds the RouterOS version, how long the router has been up, and the bytes each interface has received and sent since it started; those counters feed the traffic history, and wired clients stay unknown.

**Devices** lists the [network devices](inventory.md#network-devices) you register, with no integration needed.
**Wi-Fi** shows [clients per access point](inventory.md#network-devices), with band and signal, for an Omada, OpenWrt or MikroTik connection
where you turned individual collection on. A UniFi console can list those clients and their access point too; band and signal appear only when undocumented readings are turned on. **Events** shows
[what changed and when](inventory.md#events-and-incidents), beside Homora's incidents. **Topology** shows
[how things are joined](inventory.md#topology). **Traffic** shows
[what your router's interfaces moved](inventory.md#traffic), once you turn recording on, and the top consumers. The page
does not exist in the Playground.

### Failure impact

On the Overview, a card says how many things are failing now, names them and gives the likely cause; **Evidence and
what is affected** opens the whole **Failure impact** report. Failures that are held back, or not checked lately, are
not counted as failing now: the card says how many are not confirmed. The same report is **Likely causes and impact** when you
investigate an incident. It puts what is failing beside what you recorded. It works with no integration. Every cause is an inference and
is labelled **probable** or **possible**, with the evidence for it, the evidence against it, what is not
known, what it affects and the way to the equipment each thing runs on.

| Cause named                     | What it takes                                                                                             |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Internet or local network       | A [connectivity reference](services-and-monitoring.md#when-homora-itself-is-offline) that did not answer. |
| Equipment                       | Its availability indicator failed, or two or more services linked to it failed within 5 minutes.          |
| A service that others depend on | It was already failing when the services that depend on it failed.                                        |

It reads service dependencies, the services linked to inventory records, what a device runs on, and the
virtual and Wi-Fi links you added in [Topology](inventory.md#topology). A Wi-Fi link counts only when one end
is identified as an access point. Cables have no direction and are not used, and neither is what a
controller or router only reports.

A cause is **probable** when something shows it directly and nothing recorded speaks against it: no
neighbour kept answering, and nothing about it is unknown. Failures with no recorded tie are listed apart.

Order matters. A dependency or indicator that had already recovered, or that answered a check after the
other one failed, is not named, and neither is one that failed only after something between the two already
had. One first seen failing up to 5 minutes later, with no check in between, stays **possible**, because
checks are periodic.

A relation counts only if you had recorded it when the failure began, whether the incident is open or over;
on an incident that is still open, a relation you have removed since is not used either. What you record during
an outage explains the next one, not this one. Links between a record and a monitor made before Homora dated
them, and the choice of indicator made then, have no date. They are used for what is failing now and for an incident
still open, where the cause stays **possible**, and not for an incident that is over, because nothing shows they were
there then. Saving the list again does not date them; to date one from now on, unlink the monitor, save, and link it
again. Editing a device without changing what it runs on keeps the date of that relation.

A reference or indicator that has not been checked recently is not counted. A reference that had answered
again before the failures began is not counted either, and one that answered after they began, while
everything was still failing, speaks against a connection cause.

While the header says **Cannot measure** and failures are held back, or some checks are not recent, the
report says no failure is confirmed instead of reporting that nothing is failing.

It only reads. It does not mute or group alerts, close incidents or change a state, and it cannot see a
relation nobody recorded. Up to 200 failing monitors are examined and relations are followed 8 steps.

Two page widgets show the same sources elsewhere: **Connectivity references** and **Network
clients** (needs an Omada connection).

## Maintenance

Open **Monitoring → Maintenance** (`/maintenance`), choose a service and press **Schedule maintenance**. Windows are listed under **Open now** and **Scheduled**, where you
can end or cancel them. While a window is open, checks keep running but the service opens no incident and sends no
alert.

![The Maintenance view](../screenshots/maintenance.png)

## The health pill

The health pill, in the header of every page, answers "is everything fine?": a colored dot and a few words (**All up**, **2 problems**, **Partly
monitored**, **No data** or **Cannot measure**); on a phone it shrinks to the dot and the number of problems (a check mark when all is
well, a question mark when the state is unknown). When the total mixes offline services, offline probes and slow ones,
the panel says how many of each. Select it to see which services are down
and for how long, plus:

| Figure                    | Meaning                                                                          |
| ------------------------- | -------------------------------------------------------------------------------- |
| **Average uptime · 24 h** | Availability across the monitored services, and how many that is.                |
| **Incidents · 7 d**       | Outages opened in the last week, compared with the week before.                  |
| **Mean time to recover**  | Average outage length over 30 days, plus the longest stretch without an outage.  |
| **Availability target**   | Progress against a 99.9% target over 30 days, with the remaining "error budget". |

Services not authorized for private-network monitoring appear as _not monitored_, not as failures.

**Needs attention** comes first in the panel, above the figures. At the end, each service has a small window colored by
state, grouped under the state's name and count; select one to open its details. When there are more than 40 in a
state, the rest are counted.

When most checks fail for the same reason, the pill says **Cannot measure**, and the affected cards, tabs and counts
show **Not measured** instead of down.

If the page stops getting statuses from Homora, a notice says how old they are and offers **Try again**, and the pill
reads **Out of date**.

## Needs attention

When services are offline, **Needs attention** groups them by what they probably share: a stopped guest or offline host
(from a linked Proxmox connection), the same error starting within ten minutes, or an address that does not answer. The
wording always says _likely_; Homora never names a fix. The causes also appear in the health pill's popover.

On the Home, each cause shows the affected service names. Open it to see the tree and the
acknowledge and mute actions.

Under each cause, a tree shows what it reaches. With a readable Proxmox connection, linked services hang from their node
and guest, each with the state the inventory reports. Without Proxmox, without a link, or when the inventory cannot be
read, services hang directly from the cause.

Each group can be **Acknowledged** (quiet until that incident ends) or **Muted 1 h**, and undone from the toast or with
**Show again**. This only quiets the dashboard: checks, incidents and notifications do not change. Each action is
recorded in the audit log.

## Status filters

On wide screens, the left column of Services has **Views** (**All**, **Offline**,
**Degraded**, **Maintenance**, **Online** and **Not measured**), **Groups** with each group's health, **Probes**, and,
when a connected Proxmox runs some of your cards, **Hosts** with each node's state and card count. Choosing a view or a
group opens Services with that filter. The view counts also include probes, and the column says how many. On smaller
screens Services shows the views as chips (or inside **Options** on a phone). Counts are live. **Degraded** means online
but slower than the limit you set (see [Services and monitoring](services-and-monitoring.md#alerts-and-states)). The
page and the filters (view, favorites, host and tag) are part of the address, so a bookmark or a shared link opens
the same cards, and they stay chosen while you move between Home and Services. On Services, the **Filters** menu groups status, group, tag and favorites in one searchable popover with removable active chips and **Clear all**. When you return to Home after an hour or more away and open incidents, active or finished maintenance, or pending agent proposals need a look, a dismissible **While you were away** card summarizes them with direct actions.

## Alerts bell

The bell counts unread notifications about confirmed outages and recoveries of services and probes. Open it to review
history and mark items as read; reading is independent of acknowledging or muting. The inbox keeps up to 90 days and
10,000 entries. See [Notifications and status page](notifications-and-status-page.md#in-app-notifications).

## Pages, groups and cards

- **Pages** sit in their own bar under the header on Summary and Services, for example _Home_, _Media_ and _Lab_, each with its service count and
  how many are down. The bar scrolls sideways when there are many pages. The list button at its end opens **All pages**
  (a bottom sheet on phones), with a search field when you have more than six, a `⋯` menu per page, and an **Add page**
  button. The `⋯` on the selected tab renames, moves or deletes it (a page with groups or widgets asks where they go
  first), and `+` creates one. Press `1` to `9` to switch. You can have up to 12 pages with unique names, also managed in **Settings → Pages**.
- **Groups** organize cards inside a page. Choose one in the **Groups** list to filter to it. Each group has 1 to 6
  columns, so a short group can use two wide columns while a long one uses six.
- **Cards** show the icon, name, address, state, latency and availability. A failing card is highlighted with why and
  since when.

## Layouts and views

Open **Display** to choose how cards look. The choice is saved in your browser; **Compact** is the default.

| Choice          | What you get                                                                                                                                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Compact**     | A small tile per service: icon, name, host, state and a thin bar. Healthy groups can collapse, and problem groups and offline cards can come first (**Account → Preferences**). The `i` button opens the drawer. |
| **List**        | A dense row per service. Best for many services.                                                                                                                                                                 |
| **Cards**       | Larger cards with the description, the uptime bar and a **Details** link that opens the drawer.                                                                                                                  |
| **Status grid** | The densest view by group: icon, name and the state in words. See [High-density layouts](#high-density-layouts).                                                                                                 |
| **Table**       | One table of every service shown, sortable, with the columns you choose.                                                                                                                                         |
| **Group**       | Cards organized by your groups (the default).                                                                                                                                                                    |
| **Host**        | Cards organized by the machine or guest they run on, for services linked to a host.                                                                                                                              |
| **Map**         | Hosts and the services running on them. See [linking a card to a host](services-and-monitoring.md#where-a-service-runs-and-what-it-needs).                                                                       |

### High-density layouts

Both are choices of this browser, like the others, and do not change TV mode or the phone and watch apps. Filters, tags,
favorites and search apply to them; **Organize** shows its usual rows.

- **Status grid** keeps your groups and their order and fits as many cells per line as the screen allows, whatever the
  group's column setting. A group heading says how many services are down or slow. Those cells have a border besides the
  word, and maintenance has a dashed one; the state is always written, never only colored.
- **Table** shows the current page's services in one list with a **Group** column, in the order of groups and cards until
  you sort it. Click a column heading to sort ascending, then descending, then go back to your order; services without a
  value stay at the end and ties go by name. **Columns** hides or reorders group, latency, uptime and last check, and
  restores the defaults. Name and state are always shown, and the name stays in place when the table scrolls sideways.
- A service's `i` button opens the same details as elsewhere; closing them returns focus to it. When states cannot be
  refreshed, the last known ones are marked **stale**.

![Cards layout with descriptions and uptime bars](../screenshots/dashboard-cards.png)

**Host** lists services under the node and guest they run on, with the latest latency and a pencil button to edit each
one, and flags those that a failing dependency may affect.
**Map** shows the same relationships as boxes, and you can drag an unlinked service onto a guest.

![Host view](../screenshots/host-view.png)

### Service map

The map answers four questions in order: is everything fine, where is the problem, what depends on it, and how do I
place the services that have no host. It is read-only toward your infrastructure: nothing here restarts a guest or a
service, opens logs, or changes Proxmox. It only saves Homora's own data: host links, the **External** mark,
dependencies and, in this browser, where you placed the boxes.

![Service map](../screenshots/host-map.png)

- **Toolbar.** Search a service, address or guest (`/` focuses it, `Esc` clears it; accents are ignored). **All**,
  **Problems** and **Not linked** show how many each holds. **Host** or **Group** arranges the same tiles by the machine
  they run on or by your dashboard groups. **Connections** shows or hides the arrows for the dependencies you recorded
  (the choice is remembered in this browser). **Collapse healthy** uses the same setting as Services.
- **Hosts and guests.** Each node shows its state in words (**Online**, **Degraded**, **Offline**), a summary such as
  _5 online · 1 offline_, and CPU, RAM and disk meters. A guest shows its type, id, state and CPU and RAM. A meter is
  left out when Proxmox did not report it (a stopped guest, an older Proxmox): it is never drawn as 0 %. A guest with
  a failing service or a stopped guest gets an _x/y online_ chip, and the chevron collapses it to its header.
- **Services.** Each tile has the service icon, its name, a status light and, when healthy, the latency. The state is
  always written in words too, never shown by color alone.
- **Connections.** Arrows point from a service to what it depends on. Pointing at or selecting a service highlights
  its direct connections and fades the others; an arrow turns red and dashed when what it points to is down.
- **Minimap and zoom.** When part of the map is off screen, a small map in the corner shows the part you are looking at;
  press or drag on it to move. Zoom from 35 % to 160 % with the buttons, or hold **Ctrl** (**Cmd** on a Mac) and use the
  wheel, which also covers a trackpad pinch. **Fit** shows everything and **Reset** returns to 100 %. When it opens, the
  map fits itself between 60 % and 120 %.

#### Arranging and connecting

- **Move boxes.** Drag a host or group by its header, or focus its handle and use the arrow keys (with **Shift** for
  larger steps). **Undo move** (or **Ctrl/Cmd Z**) takes a move back and **Auto arrange** returns to the automatic
  layout. Positions are saved in this browser only, separately for **Host** and **Group**: they are not part of backups
  or exports. A box added later appears below the ones you arranged. A box that grows, for example when a guest is
  expanded, may overlap its neighbor until you move it.
- **Record a dependency.** Drag the **+** on the edge of a service onto the service it depends on. Clicking the **+**, or
  **Add dependency** in the details, lets you choose the second service with a click or the keyboard.
- **Shortcuts.** Right click a service (long press, or the context menu key) to open it, copy its address, see its
  details, add a dependency or edit it. **New service** is at the top of the map.
- **Details.** The panel has two tabs: **Overview** and **Dependencies**.

Without a host connection the map opens grouped by your groups. On phones it cannot be arranged or changed.

#### Finding a problem

**Problems** collapses and mutes every guest that is fine and keeps the ones with a failing or slow service, a stopped
guest or an offline host in focus. Nothing is removed: a collapsed guest still lists its services in the **Host** view
and in the details panel. When nothing is wrong, the map says so.

![The map filtered to problems, with the details of a failing service](../screenshots/host-map-problem.png)

Select a tile to open the details on the right (a sheet at the bottom on narrow windows). For a failing service the
panel opens with **Needs attention**: the reason of the last check, how long it has been down and why (host offline,
guest stopped, service not responding). It also shows uptime, where it runs, **Reached through** on the **Dependencies** tab (the chain of
dependencies in front of it) and read-only actions: **Open service**, **Open card in Services**, **Change host** and
**See uptime and incidents**. Selecting a guest shows its load and its services.

#### Services without a host

**Not linked** lists the services that run on no guest yet.

- Drag a service onto a guest, or select it and use **Change host**; both save exactly the same link.
- **Find matches** reads guest configurations once, on request, and shows the suggestion on each tile with how strong
  it is and the evidence behind it (the same rules as [suggested hosts](services-and-monitoring.md#where-a-service-runs-and-what-it-needs)).
  **Link N suggested** links only the strong, unambiguous ones, and a toast offers **Undo**. A weaker match can be
  accepted or dismissed from the details panel.
- **Mark as external** is for services that run nowhere in your infrastructure (a cloud service, a VPN). They move to
  **External**, leave the suggestions, and appear in the **Host** view too. **Move to Not linked** undoes it, and so
  does dropping a service on **External**.

**Display** also sets descriptions and the uptime period (24 h, 7 d or 30 d), also in **Account → Preferences**.

### Details drawer

The `i` button, **Details**, a health-pill window or a name in **Needs attention** shows the service in the right
column on wide screens, and otherwise opens a side panel (a bottom sheet on a phone) with the state, **Open** and **Copy address**, availability, latency, recent incidents and a link to the full
page. When an offline host or a stopped guest explains the failure, the panel names it, says how many services it
affects and links to the map. For a card that is not monitored because it lacks permission, **Review the monitoring
permission** opens the form on the **Access** tab; a loopback address is explained instead, since it cannot be allowed.
A short history is stated as such. `Esc` closes it.

![The details drawer of a failing service](../screenshots/dashboard-drawer.png)

### Favorites

**Pin** a service from its details to show it in the **Pinned** row on the Summary and above the groups on Services, on
every page. **Favorites** in the left column shows only pinned services. Pins are included in export and import.

### Widgets on Services

From 1280 px, a page's widgets are at the top of the right column of Services. Selecting a service shows its details in
their place, and **Back to widgets** returns. **Hide widget panel** in the left column moves them above your groups, which
is also where they are on narrower screens, in a section that starts collapsed. Your choice is saved in your browser. A widget that
cannot refresh keeps its last reading and says how old it is.

## Search: the command palette

Press `Ctrl K` (`⌘ K` on macOS) or `/` from anywhere.

![The command palette filtering services that are down](../screenshots/command-palette.png)

- Type part of a name, short link alias, group, description or host. Matching tolerates accents and missing letters.
- Filter with prefixes: `status:down` (also `up`, `online`, `unknown`, and the Portuguese `fora`, `indisponível`, `disponível`) and `group:Media` or `group:"Developer tools"`.
  Combine them with text, such as `status:down plex`. Start with `>` to list only commands, or `@` to search only the
  inventory. While the input is empty, the same filters are buttons under it.
- Sort by **Relevance**, **Name** or **Status** from the menu under the input.
- `Enter` opens the service; `Shift Enter` jumps to its card; `Alt Enter` copies its address. Services that are up show
  their latest latency.
- **Actions of a service:** press `→` or `Tab` on it, or use its `⋯` button, to open it in a new tab or in this one,
  copy its address, see details and history, go to its card, edit it, schedule maintenance for it, pin it to the Home,
  or acknowledge its outage. Pinning and acknowledging offer **Undo**; the palette never deletes. `Escape`,
  `Backspace` on an empty input or **Back** returns to the search.
- **Commands:** go to any screen or tool; change the view, theme, page or language; open the shortcut list or sign out.
  Settings and account subsections appear as you type, also by related words such as "password" or "export".
- From two characters on, it also finds inventory equipment, integrations, probes, heartbeats, agents, runbooks and
  recorded solutions. An integration or an agent opens its details; a probe or a heartbeat is highlighted in its list.
  If part of the search cannot be loaded, the palette says so.
- The empty palette lists the last five services and commands you used in this browser.
- Extra addresses of a service show under it while you search.

### Web search (optional)

Turn it on in **Account → Preferences** to add "Search the web" to the palette. It is off by default.
Nothing is sent until you choose it, and then only the text after the prefix goes to the engine.

| Prefix  | Engine     | Prefix | Engine    |
| ------- | ---------- | ------ | --------- |
| `!g`    | Google     | `!w`   | Wikipedia |
| `!ddg`  | DuckDuckGo | `!gh`  | GitHub    |
| `!b`    | Brave      | `!yt`  | YouTube   |
| `!bing` | Bing       |        |           |

For example, `!w jellyfin`. The selected engine is named in the action. Select the action to open a new tab; typing alone sends nothing.

### Ask an AI (optional)

In **Account → Preferences**, enable **Ask an AI** and choose a preferred service. When you type in the palette, the preferred service appears first, followed by the other available destinations: ChatGPT, Claude, v0 and Scira. Selecting one opens its website in a new tab with the free text in the URL; service and group filters are removed. No Homora data is added automatically. The preference is saved only in this browser.

The external service receives the text, and URLs may appear in browser history or other logs. Avoid entering secrets. Depending on the service and login state, you may need to sign in or submit the prefilled question yourself. This shortcut does not connect the AI to Homora or its MCP server.

## Keyboard shortcuts

Press `?` to see the list in the app. Single-key shortcuts can be turned off in **Account → Preferences**;
`Ctrl`/`⌘ K` always works.

| Keys         | Action                            |
| ------------ | --------------------------------- |
| `Ctrl/⌘ K`   | Open or close the command palette |
| `/`          | Open the palette                  |
| `?`          | Show all shortcuts                |
| `g` then `h` | Go to the Home                    |
| `g` then `p` | Show what is offline              |
| `g` then `i` | Go to Integrations                |
| `g` then `a` | Go to Agents                      |
| `g` then `t` | Go to Activity                    |
| `g` then `s` | Go to Settings                    |
| `n`          | Add a service (Home and Services) |
| `1` to `9`   | Switch page (Home and Services)   |

## Organize cards and groups

Press **Organize** on the Services toolbar (on a phone, inside **Options**). This is also where you edit and delete
services and groups.

![Organize mode](../screenshots/organize-mode.png)

- **Drag** a row by its handle to reorder, or use the **up and down arrows** (they work from the keyboard).
- The **⋯** menu on a row moves a service to the top or to another group, edits it, or removes it after confirmation.
- **Add service** opens the new service form (as do `n` and the command palette).
- **New group** creates a group; the controls beside a group name move or rename it.
- Press **Done** when finished.

Everything you can do by dragging also works with buttons and menus.

### Shortcuts with right click

Right click a service card (long press on a touch screen, or the context menu key) to open it, copy its address, see its
details, edit it or move it to another group. Right click a group name to move it up or down, and, for a group you
created, to rename it or remove it (removal is offered only while the group is empty). Each shortcut is also available
elsewhere in the page, so nothing depends on the right click.

## Widgets on the dashboard

**Page widgets** (a clock, monitoring summaries, live readings from an integration) belong to a page and appear on its
[Summary](#customize-the-summary) and on [Services](#widgets-on-services) (the Summary's own appear only on the
Summary). A page holds up to 40. Add one with
**Customize → Add widget** on the Summary, or with the dashed **Add widget** tile on Services (on a phone, shown in
**Organize**). Each widget's **⋯** menu edits, moves or removes it. Sizes are set by dragging on the Summary; on
Services a widget offered as **wide** uses two columns above the groups when there is room. Widgets can also be attached
_inside_ a card. See [Integrations and widgets](integrations-and-widgets.md) and the [widget gallery](widget-gallery.md).

## Other addresses (Links)

A service can be reachable more than one way, such as by domain and by LAN IP. In the service form, open **Other
addresses** and add up to 10. Each can have:

- a name;
- a type: a colored label such as _LAN_ or _Admin_, shared by all services and saved immediately;
- its own **Open in** setting (new or same tab), otherwise the service's.

Services with extra addresses show a **Links** button on the card and in lists, with the main address first and a copy
button on each (a bottom sheet on a phone). Only the main address is monitored.

## Service details

Click **Details** or **Incidents and charts** on a card (or choose a service in the palette) to open its page at
`/services/<id>`.

![A service's detail page](../screenshots/service-detail.png)

It shows uptime for 24 hours and 7, 30 and 90 days with the change from the previous period (or how long has actually
been measured, when the history is shorter than the period), a latency chart with
median and p95 lines and incident markers, a 90-day heatmap, and a breakdown of why checks failed. **Schedule
maintenance** pauses checks for a planned window. See [Services and monitoring](services-and-monitoring.md) for how
the numbers are calculated.

## On a phone

The layout collapses to one column. A floating bar at the bottom, on every page, opens **Home**, **Services** and
**Agents**; **More** holds **Maintenance**, **Map**, **Probes**, **Integrations**, **Activity**, **Settings** and
**New service**. The header keeps the search, the health pill, the bell and your account menu, and **Summary**,
**Services** and **Maintenance** share a row under it. On Services, **Options** holds the state filter, the arrangement,
the layout, **Organize** and the suggested hosts. Background-image editing needs a larger screen, and the service map
points to the host list.

<p align="center"><img src="../screenshots/mobile-dashboard.png" alt="The dashboard on a phone" width="260"></p>
