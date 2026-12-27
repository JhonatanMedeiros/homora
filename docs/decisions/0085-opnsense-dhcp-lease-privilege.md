# ADR 0085: OPNsense DHCP lease privilege

**Status:** Accepted. Tried on a virtual OPNsense 26.7 firewall on 2026-12-26, not on hardware.

## Context

The OPNsense summary, interface counters and ARP/NDP neighbors use named privileges in
OPNsense 26.7.11. None of them is **All pages** (`page-all` in
`src/opnsense/mvc/app/models/OPNsense/Core/ACL/ACL.xml`). Kea leases are different.

`Services: DHCP: Kea(v4)` (`page-dhcp-kea-v4`) and `Services: DHCP: Kea(v6)`
(`page-dhcp-kea-v6`) live in `src/opnsense/mvc/app/models/OPNsense/Kea/ACL/ACL.xml` in core,
not in a plugin. Each pattern is `api/kea/dhcpv4/*` or `api/kea/dhcpv6/*`, `api/kea/leases4/*`
or `api/kea/leases6/*`, and `api/kea/service/*`. The lease pattern covers `GET .../search` and
`POST .../delLease`. The service pattern covers starting and stopping Kea. There is no
read-only lease privilege in this tag.

A neighbor is not presence, and a lease is not presence either. The base reads are useful
without DHCP. The wider privilege is only justified when a person asks for the lease list
and has already consented to individual collection.

## Decision

- The connection has an optional boolean, `readDhcpLeases`, off when missing or false. A
  stored connection or a portable export from before the field existed stays valid.
- The form shows help, and a warning only while the field is on: the Kea privileges can also
  change DHCP, delete leases and control the service. Homora only reads leases, and only
  while the field is on. The same warning is in the guides, in English and Portuguese.
- Homora calls `GET /api/kea/leases4/search` and `GET /api/kea/leases6/search` only when the
  stored value is exactly `true` and the host asked for individual clients. It never calls
  `delLease`, the DHCP configuration endpoints, or the service endpoints.
- A refusal, a missing Kea plugin, or any other lease failure is a gap (`leases-unavailable`).
  It does not fail the summary, the counters, or a neighbor read that succeeded.
- `state === 0` is an active lease in Kea. It is stored like an OpenWrt lease that has no
  station: not online, and wired and wireless stay unknown rather than zero.
- The privilege cannot be narrowed on 26.7.11. A later tag that adds a read-only lease
  privilege should replace this decision.
- A search that succeeds with no rows, including while Kea is stopped, is an empty list, not
  the `leases-unavailable` gap.

## Validation

On the virtual firewall, a user without **All pages** could read each documented endpoint only
with its own privilege. HTTP 403 was `{"status":403,"message":"Forbidden"}`. Either Kea
privilege alone could start and stop both Kea servers. The v4 privilege could not read or
change v6, and the reverse. With both privileges, deleting a missing lease was authorized and
stopping and starting the service succeeded. Adding a firewall rule stayed forbidden. Without
them, delete, service status, service stop and adding a rule were all forbidden. The form
warning matches that. With the field off, the firewall log showed no Kea request. With the
field on, both searches were read only while individual collection was consented.
