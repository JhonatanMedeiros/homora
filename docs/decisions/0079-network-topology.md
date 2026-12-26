# ADR 0079: Network topology

**Status:** Accepted, including deriving a subnet from a reported address and showing it as
unconfirmed. Implemented and tested with synthetic data only.

## Context

People want to see how their network and services are joined. Homora already records most of it:
the equipment a device runs on, the address plan, service dependencies, the monitors linked to a
record, and the access point a source puts a client on
([ADR 0056](0056-physical-inventory.md), [ADR 0074](0074-network-devices.md),
[ADR 0075](0075-network-client-collection.md)). A second copy of any of these would drift. The
service map by Proxmox host shows where services run; it cannot show cables or segments, and it is
of little use without Proxmox. Lines of an inventory diagram are a drawing and change nothing.

## Decision

- **Three views, read on demand** (`modules/inventory/topology`): physical (cables, wireless,
  hosting), logical (VLANs, subnets and who is in them) and services (dependencies and linked
  equipment). Nothing is stored for them and nothing is probed.
- **Every link says where it is recorded and who confirmed it.** `confirmed` was recorded by a
  person; `observed` is what a consented source reports; `derived` is a subnet Homora chose because
  a reported address falls in exactly one recorded range. An address in more than one is placed in
  none. A sighting without consent, or ended, draws nothing; an expired one is marked out of date.
- **One new table**, `inventory_topology_links`, holds only what no existing record can: a link between two pieces of equipment, membership of a subnet or VLAN, which record a reported
  access point is, and which equipment the internet enters at. Service dependencies and monitor links
  are added and removed where they already live.
- **The internet entry is a person's statement.** No source or record says where the internet comes
  in, so it is never inferred, from a WAN interface, an address or a name. Without it the internet
  stands apart. With it, it is a manual link like any other: dashed, listed, ended and erased the
  same way. Several pieces of equipment may each have one, as with two providers. It adds no state:
  what the node shows still comes from the connectivity references.
- **Validity is an interval.** A manual link starts when it is recorded and ending it keeps the
  interval. A new link never changes a closed one. The newest 2,000 ended links are kept, access
  point identifications included, and one added by mistake can be erased. Archiving a record ends
  its links, as it releases its addresses and rack units; restoring does not reopen them. Records that keep only their last edit (hosting, the address
  plan) show it as the earliest time they are known to have held; monitor links show no start.
  Nor does a link a source reports: the time a source has listed the same access point or address
  is shown as the source's, because which record or subnet that is may have been said later.
- **The view is the present.** It takes no past instant, and nothing in it is evidence about an
  earlier one. A later view of the past has to follow [ADR 0078](0078-network-events.md) and answer
  unknown outside what was recorded then.
- **Conflicts are shown, never resolved.** Two sources putting one client on different access points
  or subnets disagree; a current source can differ from a recorded wireless link or address; hosting
  and dependencies can form a loop. Cable rings are ordinary and are not reported.
- **Consent and removal.** Editing a connection ends its access point identifications, and deleting
  it deletes them. Deleting a record, subnet or VLAN deletes the links that name it, and the
  deletion preview counts a record's links.
- **Privacy.** The route is for the signed-in web interface only. Nothing is added to MCP, public
  status, device routes, TV mode, widgets or notifications. Clients no record claims are only
  counted. The audit names a link by number.
- **Drawing without a dependency.** The web lays out each joined group as a tree and draws lines in
  SVG behind ordinary buttons; on a narrow screen it is an indented outline. The list says every link
  in words and is the accessible form. In a large network the leaves of one node fold into a group
  that a person can open, those not answering or in conflict staying outside it. At most 150 boxes
  are drawn, except that a group a person opens always shows eight of its members; a network that
  does not fit even folded is listed until a search narrows it.

## Portability

A portable file carries the manual links in force, internet entries included (format version 15,
only when there are any).
Access point identifications and ended links stay in the installation. An import adds a link only
when the same pair was never linked here, so importing a file again does not bring back one a person
ended.

## Consequences

The topology works with no integration, Proxmox or Docker. Wired clients have no observed link,
because no adapter reads switch ports. The layout is automatic; positions cannot be arranged by
hand, which inventory diagrams still allow. The migrations add one table, and then rebuild it to add the internet entry, keeping every row
and identifier. They invent no link from existing data. An older release cannot open the migrated database or import a version 15 file. Real
networks and screen readers were not used to validate this.
