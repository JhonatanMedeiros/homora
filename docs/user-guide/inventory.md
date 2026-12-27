---
description: 'Record your equipment and parts, place them in racks, plan addresses, estimate energy, draw diagrams and print labels.'
---

# Physical inventory

**Inventory** records the equipment and parts you own: what they are, where they are, what is inside them and what needs
attention. It works on its own. No integration, Proxmox host or AI agent is needed, and nothing in it changes your
network or your hardware.

Nothing is created from your existing services or hosts. The list starts empty.

![Inventory records](../screenshots/inventory.png)

## Records and categories

Select **Add item**. Only a name and a category are required. Everything else is optional: manufacturer, model, serial
number, asset tag, supplier, purchase date and amount, warranty, location, notes and specifications.

- An empty amount means unknown; `0` means it was free.
- Homora warns when another record has the same serial number, asset tag, or name and model. It never merges records.
- **Duplicate** copies the category, manufacturer, model and specifications, not what identifies one unit.
- The starter categories are server, mini PC, NAS, networking equipment and UPS for equipment, and disk, memory and
  expansion card for parts. You can add categories with their own specification fields. A category can be deleted only
  when nothing uses it.

The list searches name, manufacturer, model, tag and serial number, and filters by kind, installation, warranty,
maintenance review, monitoring link and archive.

## Installed parts and maintenance

On an item, **Install a part** moves a spare into it on the date you choose. **Replace** puts a spare in the old part's
slot and returns the old part to stock, and **Move** takes a part to another item. Both records keep their installation
history.

**Record intervention** writes what was done, on which date and which parts were replaced. **Schedule review** sets the
next one. Homora lists due and overdue reviews in Inventory but sends no reminders.

## Archive, retire and delete

- **Retire** keeps the item listed as no longer in use.
- **Archive** takes it out of the lists and keeps its history. Its rack units, place in another item and IP addresses
  are released, its [topology](#topology) links are ended and the readings network sources linked to it are unlinked, as
  the confirmation shows. Parts installed in it stay in it. **Restore** offers to take back what is still free; nothing
  is reclaimed on its own, and ended links are not offered back. Unlinked readings are not linked again: do it on the
  device after restoring.
- **Delete permanently** cannot be undone. Installed parts must be removed first. Histories that named the item keep its
  name without a link, diagrams show it as missing and printed labels stop working.

## Locations and racks

![A rack and what is mounted in it](../screenshots/inventory-rack.png)

**Locations** are nested places such as home, office or cabinet, up to eight levels, shown as a tree with the racks and
items of each place. Choose a place to edit it, delete it or list what is in it. With the keyboard, Up and Down move,
Right opens or enters a branch, Left closes it or goes to the parent, Home and End jump, and Enter selects. **Racks** have 1 to 100 units. Place equipment by unit
number, drag it, or focus its handle and use the arrow keys. Homora refuses overlapping positions and shows the free
runs and the largest contiguous space. Equipment does not need a rack.

## Monitoring and suggestions

On an item, **Link monitors** associates services and probes with it. One of them can be the availability indicator. A
service being down does not by itself mean the hardware failed, and an old reading is labeled as outdated. The association shows from the other side too: a service page and the
**Probes** list name the equipment.

**Suggestions** reads your Proxmox and Beszel connections, when you have any. Nothing is saved until you confirm it, and
adding something requires confirming that it is physical equipment: a virtual machine or a monitored system is not proof
of hardware. A suggestion never overwrites what you typed unless you tick the value.

Limitations: a source that stops listing something is shown while the suggestions are read, but no "missing" state is
stored. Real Proxmox and Beszel installations were not used to validate this; synthetic data was.

## Address plan

**Network** records contexts, VLANs, IPv4 and IPv6 subnets and reserved or assigned addresses. An address is unique
inside its network context, so the same range can exist in two contexts. It is a record of your plan: Homora never probes
addresses, configures DHCP or changes monitors. A range with nothing recorded is not proof that it is free.

## Network devices

**Network → Devices** (`/network/devices`) lists the phones, computers and other things on your network. It works with
no integration: you register each one by hand, or start from equipment that is already in the inventory and is not a
device yet. A device is an inventory record with a network profile, so its name, notes, services, probes and planned
addresses are the same ones the inventory shows, never a second copy.

![Network devices with where each one connects, its signal and its traffic](../screenshots/network-devices.png)

A device can have an icon from the built-in set, tags, a connection type (wired, Wi-Fi or virtual), MAC addresses and a
**host**. The host is something you confirm; Homora never guesses it. A host you archive later stays on the device, and
editing the device keeps it. Open a device for its sheet.

**Type and drawing.** Under **Type** in the device form you can say what the thing is: router, switch, access point,
server, mini PC, NAS, UPS, computer, laptop, phone, tablet, watch, TV, speaker, game console, camera, doorbell,
printer, smart plug, thermostat or robot vacuum. Every screen of **Network** draws it accordingly. An icon you chose
comes first; then the type you stated; then what the record already says, which is an access point you identified in
[Topology](#topology) or the **Server**, **Mini PC**, **NAS** or **UPS** category; otherwise a neutral drawing. Homora
never guesses a type from a name or a maker, and the **Networking equipment** category gives none, because every new
device starts in it. A client linked to no record also gets the neutral drawing.

Search by name, tag, address, MAC or host. The quick filters **All**, **Online**, **Wi-Fi**, **Wired** and
**Attention** show how many devices each holds; **More filters** has state, connection type and source. A device needs
**Attention** when it does not answer, has a difference to review or reports a signal of -70 dBm or weaker.

The table shows where each device is connected, its signal, its average rate, the last hour and the volume of the last
24 hours. The last hour is twelve five-minute blocks, received above the line and sent below it; a block nobody measured
is left empty, which is not zero. On a phone the table keeps the device, its rate and the 24-hour volume. **—** means no
source reports the value, which is not zero. Rates are averages of a five-minute block, not live; a rate too small for two decimals is written **<0.01**, and **0**
is only a measured zero. When two clients linked
to one device are measured in the same block, such as a laptop on its cable and on Wi-Fi, their rates are added; a block
where it only switched from one to the other can therefore read higher than it was. Rate and volume need individual
collection and a source that counts per client, and include local traffic.

A right click, a long press or the context menu key (or Shift+F10) on a row offers **Open record**, **See on the map**,
**Copy address** and **Edit device**. All of them are also on the device's page or on the topology map.

| State             | What it rests on                                                                                                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Online**        | A connected source currently reports it as present, its availability check answers, or a controller reports the access point you identified it as connected.                                             |
| **Not answering** | Its availability check does not answer and no source says it is there, or a controller reports its access point disconnected and nothing else sees it.                                                   |
| **Out of date**   | The last evidence is no longer current. That does not mean the device is off.                                                                                                                            |
| **Unknown**       | Nothing shows whether it is on: nothing observes it, a source only lists it (an address lease, for example) or had its collection turned off, or what says it is there and what says it is not disagree. |

**Access points.** A controller reports its access points, not which of your records each one is. Once you say so in
[Topology](#topology) with **Which device is it?**, that record is **Online** or **Not answering** as the controller
reports it, and the list shows **per** and the name of the connection. This needs individual collection on. A reading
that is old, failed or does not list the access point says nothing, and the record falls back to what else is known. If
the controller reports it disconnected while a source or its availability check still sees it, the state is **Unknown**
and the difference is listed for you to review.

Records are never merged or linked because an address, a name or a MAC address matches. The same address in two networks
belongs to two devices, a device keeps its notes when its address changes, and a private or random MAC address is marked
as one that may change. Differences are listed on the sheet under **Review these differences** for you to decide.

**Sources.** You need none. A TP-Link Omada connection can report individual clients, wired and Wi-Fi, but only after
you turn collection on for that connection; it is off by default and editing the connection turns it off again. Homora
then reads the client list about once a minute and keeps addresses, MAC addresses, host names and, for Wi-Fi clients,
the access point, band and signal. You can turn it off and erase what it collected at any time. Devices, notes and
services stay. Items a source sees are not linked until you say which device they are. Unlinked items (at most 500 per
connection) and replaced readings are dropped after 24 hours. The latest reading of a linked device is kept until you
erase it, unlink it, archive the device or remove the connection. A reading unlinked by you or by archiving goes back to
the waiting list for another 24 hours, however old it is.

An OpenWrt connection can too, under the same consent. It reports the Wi-Fi stations of its own radios and the DHCP
leases. A lease with no station is kept as **Listed, not seen connected**, and since OpenWrt does not say which wired
devices are connected, that count is unknown rather than zero.

A MikroTik connection can too, under the same consent. It lists the Wi-Fi stations from the `wifi`
menu and from `wireless`, including when the `wifi` table is empty. A station seen in both is
listed once. A DHCP lease does not prove presence and does
not create a client: it only fills the name and address of a station already seen. Wired clients are
not observed, so that count stays unknown. Interface counters are what the router received and sent,
and they feed the traffic history Homora already keeps, because any integration that reports counters
is a traffic source. On a virtual CHR 7.25.3 with no radio, the Wi-Fi table was empty, the DHCP
client was not listed as a device, and the interface counters matched the router.

A UniFi console can too, under the same consent. It lists connected clients from the official local
API. The access point of a wireless client is the device named by its uplink when that device is an
access point. VPN and Teleport clients are not treated as wired or Wi-Fi. The official API does
not include band, signal, bytes per client or interface counters. With **Undocumented readings**
on, off by default, a station joined by MAC can add band and signal, and the traffic page can read
WAN counters. Client bytes stay unknown. On virtual UniFi OS Server 6.0.24 with Network 10.6.109
and no adopted devices (2026-12-26), the official lists and the optional paths were empty. Signal,
band and counters were not present. No hardware was used.

An OPNsense connection can list ARP and NDP neighbors under the same consent. This was checked on a
virtual OPNsense 26.7 firewall on 2026-12-26, not on hardware. A neighbor is not
presence: Homora cannot tell cable from Wi-Fi, so those counts stay unknown rather than zero. There
is no band or signal. **Read DHCP leases** is off unless you turn it on. The OPNsense privileges
Services: DHCP: Kea(v4) and Kea(v6) can also change DHCP, delete leases and control the service.
Homora only reads leases, and only while that is on and collection is consented. A lease is not
presence either. See the [OPNsense reference](../integrations.md#opnsense).

**Router ports.** **Network → Overview** lists, for an OpenWrt connection, the ports its system declares: each one's
name, **Link up** (with the speed, when the driver reports it), **No link**, **Port disabled; cable unknown** or **No
reading**. **No link** does not mean the port is free: the cable may lead to a device that is off. **WAN** and **LAN**
come from the configuration in use, and a port whose role cannot be told for sure has neither, as on a router used as an
access point. The list is ordered by name and does not show where each port is on the box. It needs no consent, because
it says nothing about who is connected, and it is not stored. It needs one permission that access lists written for
earlier versions do not have. The permission is optional: what it reads can also hold the router's factory Wi-Fi
password, which Homora discards but the login can read; see the [OpenWrt reference](../integrations.md#openwrt).
Routers with a swconfig switch and Omada controllers show no ports. The list was checked against a virtual x86
router, never against a router's hardware.

**Wi-Fi.** **Network → Wi-Fi** (`/network/wifi`) shows, for each connection with collection on, its Wi-Fi clients, access
points, weak signals and, for Omada, the controller's unresolved alerts of the last 24 hours. Each access point has its
clients per band and by signal, each drawn as its record says: **good** above -60 dBm, **fair** from -60 to -69, **weak** at -70 dBm or weaker. A client
whose signal the source states only as a percentage, or not at all, is in none of the three. An access point that is not
connected and lists nobody shows `—`, not zero. What each connection reports about its equipment, and the switch that
turns collection on or off, are below. A client that is not in the latest reading is not shown, and Homora does not guess
whether it moved, left or disconnected. When a reading is incomplete, old or failed, the screen says so: counts that may
be low are marked with `≥`, and `—` means the source gave no usable answer, which is not zero.

![Wi-Fi clients, bands and signal by access point](../screenshots/network-wifi.png)

The fields depend on the Controller version and on what the credential may see. See the
[Omada reference](../integrations.md#tp-link-omada-controller), the [OpenWrt reference](../integrations.md#openwrt),
the [MikroTik reference](../integrations.md#mikrotik), the [UniFi reference](../integrations.md#unifi-network)
and the [OPNsense reference](../integrations.md#opnsense), which also list what has not been verified on real equipment.

The individual consent also covers how much data each client moved, when the source counts it
(see [Traffic](#traffic)). A connection whose collection was already on before this was added is not
asked again: it starts keeping these volumes after the upgrade. Turn collection off for that
connection if you do not want them.

**Removing.** A device registered here is deleted entirely, with its notes. Equipment that was already in the inventory
only loses its network profile and readings. Services and probes stay in both cases.

## Traffic

**Network → Traffic** (`/network/traffic`) shows how much each network interface of your router
received and sent over time. It needs an [OpenWrt](../integrations.md#openwrt),
[MikroTik](../integrations.md#mikrotik) or [OPNsense](../integrations.md#opnsense) connection, or a
UniFi connection with **Undocumented readings** turned on. Other connections do not report
interface counters. The official UniFi API does not publish them; the optional read uses paths
Ubiquiti does not document and can stop after an update.

![A day of traffic on the internet interface of a router](../screenshots/network-traffic.png)

Recording is **off** until you turn it on for a connection. Homora then reads the byte counters about
once a minute and keeps totals per minute for 24 hours, per 5 minutes for 7 days and per hour for 90
days. No client is identified. Stopping keeps what was recorded until it expires; **Erase history**
removes it at once. Deleting the connection removes it too.

Editing a connection does **not** erase its traffic history. If you point it at another router, or
another router takes the same address, both appear in the same chart and totals, with nothing marking
where one ends. Use **Erase history** if you do not want them together.

- Above the chart are the rates of the last minute measured in the past hour, with its time, what the
  period received and sent, and how much of the period was measured, with the number and length of
  the stretches that were not. In the chart, received is above the axis and sent below it, each bar is
  the average of one step (one minute to 12 hours, by period), and a shaded column was not measured.
  **Show the rates as a table** has the same values.
- Choose the interface and the period: 1 hour, 24 hours, 7, 30 or 90 days. The WAN interface comes
  selected: there, received is download and sent is upload. Interfaces that share a device, such as
  `wan` and `wan6`, are one entry, because they count the same bytes.
- Rates are averages in Mbps over the time actually measured; totals are in bytes. They are not a
  speed test.
- A restart, another router answering at the same address, a counter that started over, a changed
  device or more than two and a half minutes between readings adds nothing. That time is unknown, not zero: the measured share leaves it out, and a step with nothing measured is shaded in the chart.
- One source is never added to another.

**Top consumers** lists, per connection, the clients that moved the most data in the last hour or 24
hours. It needs individual collection turned on for that connection, and a source that counts per
client: OpenWrt or MikroTik for their Wi-Fi stations, or an Omada Controller 6.2 or later. UniFi and
OPNsense connections do not give Homora bytes per client. The figures include
traffic inside your network, so they are not internet usage. They are kept for 24 hours. Turning
collection off or editing the connection removes them, and a backup made with `bun run backup`
does not carry them.

**Internet.** **Network → Internet** shows one card for each
[connectivity reference](services-and-monitoring.md#when-homora-itself-is-offline), external ones first, with what it
answers now and a bar for each half hour of the last 24. A grey bar had no check with a result, which is not an answer.
The bars can be read with the pointer or the arrow keys.

**Speed tests.** The same tab reads the history kept by your Speedtest Tracker, for 7, 30 or 90 days or all of it, up to
the newest 10,000 tests. It shows download, upload and ping of the latest completed test, each with the median of the
period, when the last test ran, speed (Mbps) and latency (ms) charted apart, and the list of tests. The median is taken
over every completed test of the period; past 200 tests Homora does not read them all, gives no median and charts only
the page listed. Homora reads the history when you open the page and does not store it. A test that failed shows no
values.

## Events and incidents

**Network → Events** puts in one list, newest first, what your network sources saw change and what
Homora's monitoring recorded. Each entry says where it came from. It works with no integration, and
then lists incidents only.

![The last day of devices connecting and leaving](../screenshots/network-events.png)

- **Presence**: a client connected, or is no longer listed as connected. These need an Omada,
  OpenWrt, MikroTik or UniFi connection with individual collection on.
- **Wi-Fi moves**: a client moved from one access point to another.
- **Failures**: an access point a controller reports offline, incidents of your services
  and probes, times Homora could not measure, and times a source could not be read.

Entries are grouped by day and hour. With the **24 hours** period, **Last 24 hours** beside the list (above it on a
narrow screen) has one row per hour, newest first, with a mark for each entry: a filled square connected, an empty
square disconnected, a circle moved to another access point, a diamond a failure, a dashed ring not measured. **no
reading** means no source read that hour, **partial reading** that one did not read all of it, and **not loaded** that
the hour is older than the list shown, so none of the three is a quiet hour. Select an hour to see only its entries;
**Whole day** returns to all. Under **Incidents** and **Internet**, partial reading marks time Homora could not
measure. When the clocks go back and two hours show the same time, each one also shows its offset from UTC.

With 7 or 30 days, **When it happened** shows how the entries spread over the period: red marks an incident, and shading
marks time a source did not fully read. With a category or device filter, the bars count only what matches it, as the
list does. Under **Incidents** and **Internet** they count incidents alone, and the shading marks time Homora could not
measure.

Filter by period (24 hours, 7 or 30 days), category and device. **Incidents** shows the incidents Homora recorded,
with the times it could not measure. **Internet** narrows that to the probes marked today as
[external connectivity references](services-and-monitoring.md#when-homora-itself-is-offline), at a public address; if
none is, the screen says so. Both leave out what network sources saw. A device filter shows the changes of that device
and the incidents of the probes linked to it. An incident entry opens its updates and
investigation, like on the service page.

Read it with these limits in mind:

- A change happened **between** the two readings shown, about a minute apart. A client is only said
  to be gone after two complete readings without it that still list its access point. If the access
  point or radio drops out of the source's list, its clients stay unknown.
- An entry is placed by the latest moment it covers, and a gap that is still open comes first.
- A **gap** is a time with no readings, for example while Homora was stopped or a source could not be
  reached. What happened in it is unknown: nothing is recorded as disconnected.
- **Incomplete** readings did not cover every client, so a missing client may still be connected.
- Several opposite changes close together are one entry with their count.
- Entries close in time are not necessarily related, and the list joins none of them. An incident entry can show the
  [likely cause](dashboard.md#failure-impact) Homora infers from your records, always marked as inferred; the newest
  five show it at once and the others on request.

Client changes are kept for 24 hours; access point changes and gaps for 30 days. Turning collection
off, erasing a source or a device, editing or deleting the connection removes them. Backups made with
`bun run backup` leave them out, and portable exports never carry them.

## Topology

**Network → Topology** shows how things are joined, in three views. It works with no integration,
Proxmox or Docker.

![The physical map, from the internet to each device](../screenshots/network-topology.png)

- **Physical**: the cables and other links you add, the equipment a device runs on or hangs from,
  and, with individual collection on, the access point each registered wireless client is on.
- **Logical**: VLANs and subnets of the [address plan](#address-plan), the addresses you recorded,
  records you add to a segment, and the subnet a source's address falls in.
- **Services**: what depends on what, and which equipment each service is linked to. It can also
  open the service map.

Each link says where it comes from. A **confirmed** link was recorded by a person. An **observed**
one is what a source reports, and a **derived** one is a subnet worked out from a reported address;
neither is confirmed.

**Map** draws each group as a tree, with the router on the left and what hangs from it to the right; on a phone it is
an indented outline. A link you added is a dashed line, a subnet worked out from an address is dotted, a conflict is
red, and the rest are solid. **Internet** stands apart until you say which equipment it enters at: use **Add internet entry**
in the physical view. That is a link you added, dashed on the map, listed in **List** and ended or erased like the
others. Nothing detects or checks it, and you can record more than one, for two providers for example. The state the
node shows still comes from the connectivity references; if they cannot be read, it stays on the map as unknown. Items without a link are listed under the drawing. In a large network, the many items under one node fold into a
group such as **40 items**; select it to show them. Items that do not answer or need review stay outside the group.

**Traffic on the map.** Where Homora can tell what one link carried, two bands run beside the last stretch of its line,
received above and sent below, thicker for more traffic, and the node shows both figures. The map then spreads its
columns apart, and a drawing wider than its frame scrolls sideways inside it. The line keeps its own stroke, so who
vouches for the link still reads the same. Only two kinds of link get them:

- the one physical link of a device whose source counts its traffic, as the average of the latest five-minute block.
  The device must have exactly one physical neighbour, not be an access point and not be where the internet enters,
  because anything that forwards for others moves more than its own counters say;
- the internet link, as the average of the last measured minute of the router's WAN interface, when there is one internet
  entry and one WAN interface with recording on.

A link without bands has no reading or measured zero; a zero is written as 0. Local and internet traffic are never added
together. These figures are not in the list's internet entry: see **Internet** and **Traffic**.

**Folding.** The **−** and **+** button at the right of a node collapses and expands what hangs from it, and **Collapse
all** and **Expand all** do it everywhere; a collapsed node says how many items it hides and how many of them do not
answer. A search opens everything. A right click, a long press or the context menu key on a node offers **Open record**,
**Collapse group** or **Expand group**, **Add a link from here** (physical view) and **Edit device**.

Select a node to see everything recorded about it under the drawing, with the way to its record. **Map** and
**List** show the same links; the list also says
since when each is known (for what a source reports, since when it has listed the same access point or
address, not since when you said which record or subnet that is), ends links and is the one to use with a keyboard or a screen reader. Search
narrows both. The map draws at most 150 boxes, though a group you open always shows at least eight of its
members; the rest are counted in it. A network that does not fit even folded is listed until you narrow it.

To add one, use **Add link** (physical and logical), **Add internet entry** (physical) or **Add dependency**
(services). For an access
point a source reports, **Which device is it?** joins it to your record; editing the connection ends
that. **End link** keeps the link in **Ended links** with the time it held, as do the access point
answers that ended; **Erase** removes one added by mistake.

Read it with these limits in mind:

- It shows what holds **now**. It says nothing about how things were joined earlier.
- An **out of date** link is the last thing a source said, not proof that it still holds.
- Wired clients get no observed link, because no source reads switch ports. Add those yourself.
- **Review** and conflict notes show disagreements. Homora keeps both sides and picks none.
- Lines of an inventory [diagram](#diagrams) are only a drawing and do not appear here.

## House plan

**Network → House** draws your home floor by floor and estimates where Wi-Fi is likely to reach. It works with no
integration.

![A floor plan with the estimated Wi-Fi signal of each room](../screenshots/network-house.png)

**Draw.** Choose **Add the first room**, then drag rooms, pull the round handle at the lower right corner of the selected
room, or type its measures in the panel. With the keyboard, arrows move the selected item and **Shift** with arrows
changes a room's size. Rooms may touch but not overlap; an overlap has to be fixed before saving. Where two rooms touch
there is a wall: select it to change between **Masonry**, **Concrete** and **Open**. A room can name one of your
[locations](#locations-and-racks), which you can also create from the panel. To place an access point, choose a registered
piece of equipment and use **Place access point**; each stands on one floor.

A right click, a long press or the context menu key on a room, wall, access point or empty spot offers the actions for
it; all of them are also buttons or fields. On a touch screen a swipe scrolls the page, and an item follows your finger
only once it is selected. **Floors** can be added, renamed, reordered and removed. Nothing is stored until you choose
**Save**; leaving with unsaved changes asks first, and if somebody else saved meanwhile you are told and nothing of
theirs is overwritten.

**Signal.** The **Signal** view paints each room for 5 or 2.4 GHz as good (above -60 dBm), fair, or weak (-70 dBm or
worse, also hatched) and lists the same figures by room in a table. **It is an estimate, not a measurement**: it uses
distance, the walls you drew and an assumed access point power, and ignores furniture, people, doors, windows, antennas
and neighbouring networks. A real house can differ a lot. **Each floor is estimated on its own; signal from another floor
is not counted.** An access point that is not answering, archived, retired or in repair is not counted, and the screen
says so. With individual collection on, the current reading of a registered wireless device whose record is at a room's
location appears beside the estimate, as a measurement of that device. See
[ADR 0083](../decisions/0083-house-plan-and-wifi-estimate.md) for the model and its sources.

**What happens to records.** Removing a location leaves its room with the last name and no location. Archiving a record
leaves its access point on the plan without counting it; deleting the record takes it off the plan.

The plan says how your home is laid out. It is shown only in the signed-in web interface: never to agents, the public
status page, TV mode, notifications or the phone and watch apps.

## Energy

**Energy** estimates consumption from the watts and daily hours you enter, each applied from its date, and prices it with
the rate in force on each day.

- There is one rate per currency for the whole installation, with a history of effective dates.
- Days without figures add nothing and are listed. Unknown is not zero.
- A part is not added on top of a device that has its own figures.
- **Add meter reading** records what you read on a watt meter. It is labeled **Measured**, shown apart and does not
  change the estimate.
- **Out of use** days do not count. A retired or archived item stops counting after its last day in use, and counts
  again from the day it is restored. Both days count: the retirement day is the last day in use and the restoration day
  is the first one back. Each stop and restoration is kept apart, so several cycles add up correctly.
- Items retired or archived before this version keep the date they were stopped. Items restored before this version
  have no restoration date stored, so their retired interval still counts as in use; the app does not guess that date.
  Meter readings are never changed.

## Diagrams

**Diagrams** is a free drawing of equipment, services, probes, notes and groups. You draw the lines: they change no
dependency, rack position or address. Only the status labels come from monitors. Arrow keys move a focused element and
Delete removes it from the drawing; undo and redo are available, and the elements and lines are also listed as text.

## Labels

**Print label** on an item, or **Print labels** on the list, produces QR codes that open the record after signing in. The
code holds the address of your Homora and an opaque reference, with no name, serial number or other detail.

Open Homora by the address other devices use before printing: a `localhost` address only works on that computer. **Print
the labels again** if the address of Homora changes, if you move to another installation by importing a portable file as
a copy (records get new references), or after deleting and recreating a record. Restoring a database backup keeps the
references.

## CSV import

**Import CSV** reads a header row and up to 500 rows (512 KB). Download the template, map the columns and preview: each
row is new, a possible duplicate or needs fixing. Nothing is written while a row has errors, duplicates are created only
if you ask, and the import is all or nothing. Custom specification fields are not imported.

## Backup and transfer

A [database backup](import-export-backup.md#backup-and-restore) holds the whole inventory and is the way to recover it.

The configuration export can also carry it: turn on **Include the physical inventory**. That file holds serial numbers,
asset tags, suppliers, prices, notes, locations and network addresses, so share it with care. On import, records already
present are left as they are, monitors are linked only when name and address both match (probes are never bound on their
own), and external sources have to be connected again. An inventory too large for the 1 MB file limit cannot be exported
this way.

Files with an inventory use format version 13, 14 when it holds network devices, 15 when it holds manual
[topology](#topology) links, 16 when a network device has a type you chose, or 17 when there is a
[house plan](#house-plan); older releases refuse a version they do not know, and files without an inventory are
unchanged. Floors in a file are added to the installation; a floor it already has is left as it is. The import preview
names any floor or access point that stays out, and a floor plan that breaks a rule of the plan is left out with a
warning while the rest of the inventory is imported. The file carries the out-of-use periods of each record, so
estimates stay the same after an import. It carries what you typed about network devices, and never what a source
collected or your consent to collect. A record that is already here does not receive the network data in the file; the
import preview names each one whose stored data differs, so you can add it by hand or import a copy.

## Upgrade and rollback

The upgrade only adds tables and columns; your cards, settings and history are kept. As with any upgrade,
[back up the database and its keys first](import-export-backup.md#backup-and-restore). To go back, restore that backup
and run the previous image with it: the older version does not understand the upgraded database, and what you recorded
after the backup is lost.

## Agents and privacy

Agents have no access unless you grant `inventory:read` or `inventory:propose`, and even then they see a short summary
and cannot change anything without your approval. Devices registered in **Network → Devices** are not shown to agents at
all, because their names often identify a person; equipment that only gained a network profile stays as it was. See [Agents and MCP](agents-and-mcp.md#physical-inventory). The
inventory is not shown on the public status page or to the phone, watch or TV screens.
