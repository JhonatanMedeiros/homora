# ADR 0076: Read-only ubus transport

**Status:** Accepted, including the new transport capability. Implemented for OpenWrt and tested
against a synthetic router; on 2026-12-25 also against a virtual OpenWrt 25.12.7, not hardware.

## Context

OpenWrt exposes its state through ubus, reached over HTTPS as JSON-RPC on `POST /ubus`. Every read
is a POST, the session goes inside the body, and the same endpoint runs commands and writes
configuration for a login that may. [ADR 0011](0011-integration-sdk.md) allows integrations only
GET, plus the fixed login POST of [ADR 0018](0018-integration-session-auth.md). Neither fits, and an
adapter must not be able to choose a method or a body. SSH and LuCI's HTML pages were not
considered: both need broader access.

## Decision

A second host-owned transport, narrower than the GET one.

1. **A closed set of calls.** `UbusReadCall` in the SDK lists nine object and method pairs:
   `system board`, `system info`, `network.interface dump`, `network.device status`,
   `iwinfo devices`, `iwinfo info`, `iwinfo assoclist`, `luci-rpc getDHCPLeases` and
   `luci-rpc getBoardJSON`. The host holds
   the same list with a response limit for each, checks every call against it at run time and builds
   the request. The only argument a caller supplies is an interface name, for `iwinfo info` and
   `iwinfo assoclist`, matching a Linux interface name. `list` is never sent. Adding a call changes
   the SDK type and the host table and needs review.
2. **Opt-in by registration.** A built-in integration declares `ubusSession: { usernameKey }` and
   receives `context.ubus`. The path is fixed at `/ubus` on the connection's origin. There is no
   user-provided path, method, header or body.
3. **Same network policy.** Requests go through the shared request function: the origin of the
   connection only, resolved and pinned addresses, private networks by opt-in, verified TLS, no
   redirects, timeouts and size limits. A CA attached to the connection is the only one trusted, so
   a public certificate for the router's name cannot receive the password; without one the public
   roots apply. Every body carries a credential, so plain HTTP is refused. Errors are fixed words;
   the router's messages are never read.
4. **Sessions.** One login at a time, kept in memory per connection revision. The router extends a
   session each time it is used, so Homora also ends it after at most five minutes: a removed or
   changed login stops working within that time even if the router is not restarted. An access
   refusal and a lost session look the same (`-32002`), so a refused call signs in once more before
   being reported as refused, however new the session is. A call the second session also refuses is
   taken as the access list for up to five minutes and causes no other login.
5. **Least privilege on the router.** The documented rpcd access list grants exactly these calls and
   no write, and a test keeps the two equal. Homora cannot verify what the login it is given may do;
   whatever that is, it sends only the listed reads.
6. **Counters for later use.** `prepareNetworkCounters` returns one sample of interface byte counters
   with router and interface uptimes. `compareNetworkCounters` gives the bytes between two samples or
   says why there are none (restart, reset, another device, gap). Nothing computes a rate or stores a
   sample yet.
7. **Unobserved is not zero.** `NetworkClientsReading.notObserved` says a source cannot tell about
   wired or wireless clients; the stored counts are then null. DHCP leases are recorded as listed,
   never as present ([ADR 0073](0073-network-observations.md)).

8. **Router ports from an optional read.** `luci-rpc getBoardJSON` (`/etc/board.json`, which LuCI also
   treats as a read) was added for the port list of the summary. Only the port names under `lan` and `wan`
   are kept. A port is listed by allow list: a declared name that `network.device status`, when it lists it,
   calls a plain network device. A role is given only when the configuration in use answers it, and a port
   that would be both WAN and LAN gets none. Refusal is normal for access lists written earlier: it hides
   the list, names the missing step and is not counted among the reads that failed. `swconfig` switches need
   a LuCI method that runs a command and returns chip port numbers, so they get an explanation instead.
   `luci-rpc getNetworkDevices` was left out: it adds addresses and only unconfigured ports.
   The permission is optional. `board.json` can also hold the factory Wi-Fi password
   (`wlan.defaults.ssids`); Homora discards it, but the login with `getBoardJSON` can read it.

## Consequences

A service whose reads are POSTs still needs its own reviewed transport; this one is about ubus and
cannot express anything else. The web API's collection counts became nullable; stored readings of
earlier versions keep their numbers and no migration is needed. Someone with the Homora host and the
stored password can do whatever the rpcd login allows, which is why the access list matters.
Behavior on real routers, including the answer shapes read from the sources, remains unverified. The port
read was made against a virtual x86 router with OpenWrt 25.12.7 on 2026-12-26; DSA switches, names printed on
the box, SFP ports and hardware remain unverified.
