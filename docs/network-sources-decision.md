# Next network source: capability and cost matrix

Status: **decided on 2026-12-26. The maintainer chose MikroTik RouterOS, UniFi Network and OPNsense**, and
all three are implemented; pfSense and SNMP are not. This page keeps the comparison that led there. What each
adapter reads today, its permissions and what was validated are in the [integration reference](integrations.md),
which wins where the two differ. This is an English-only maintainer record. The sources were consulted on
**2026-12-24**, before any product was run.

## Recommendation at the time

Pilot **MikroTik RouterOS 7 over its REST API**.

- One documented menu gives each Wi-Fi client its interface, band, signal in dBm and byte totals
  ([M3]), and two others give interface byte counters ([M2]) and DHCP leases ([M4]). Among the sources
  read here, it is the only one that documents all of these.
- Reads are `GET` with HTTP Basic ([M1]), which Homora's transport already sends ([H1]). No new
  transport is needed.
- MikroTik documents a group for monitoring that lacks `write`: `read,api,rest-api` ([M1]). It still
  allows some `POST` commands, so Homora's own GET-only transport remains part of the guarantee.
- The test hardware is inexpensive: a hAP ax² is listed at a suggested US$156 and ships the `wifi`
  package ([M9]).

This rests on documentation, not on demand. Which equipment the maintainer and users own was not
researched. If it is mostly UniFi, an inventory-only UniFi pilot is the alternative, without band,
signal or traffic history.

## What Homora already covers

The comparison is about the **next** source. TP-Link Omada and OpenWrt already have adapters for
individual clients ([ADR 0075](decisions/0075-network-client-collection.md)). OpenWrt also reads
interface counters ([ADR 0076](decisions/0076-ubus-read-transport.md)) and has not been validated on a
real router [H2]. Both are outside this comparison. A new adapter would plug into the same two hooks,
`prepareNetworkClients` and `prepareNetworkCounters` [H3].

## How to read the matrix

- A code such as U1 means the statement comes from that entry in [Sources](#sources).
- **Not in** a source means that document was searched and no such field or endpoint was found. It does not
  prove the product cannot do it.
- **Unverified** means nothing read settles it. Do not turn it into a yes or a no.

Documented is not tested. Nothing below was exercised against a product.

## Data each source documents

| Capability              | UniFi Network (local)                                | MikroTik RouterOS                                                                 | OPNsense                                                                    | pfSense Plus (Nexus)                                                                  | SNMP (standard MIBs)                 |
| ----------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------ |
| Connected clients       | Yes, wired, Wi-Fi, VPN and Teleport [U1]             | Wi-Fi clients [M3]; a list of wired clients is unverified                         | ARP and NDP tables only [O2]; neighbours are not presence                   | ARP table and leases with `online_status` [P3]; how presence is decided is unverified | Not in [S1]; vendor MIBs unverified  |
| Client's access point   | `uplinkDeviceId` [U1]                                | The router's own radio interface [M3]; managed access points (CAPsMAN) unverified | Not in [O2]                                                                 | Unverified                                                                            | Unverified                           |
| Client band             | Not in [U1]; the access point's radios have one [U1] | `band` [M3]                                                                       | Not in [O2]                                                                 | Unverified                                                                            | Unverified                           |
| Client signal           | Not in [U1]                                          | `signal`, dBm [M3]                                                                | Not in [O2]                                                                 | Not in [P3] for LAN clients; its `rssi` belongs to the firewall's own interfaces      | Unverified                           |
| Client byte totals      | Not in [U1], except for hotspot guest authorizations | `bytes` tx/rx [M3]                                                                | Unverified                                                                  | Unverified: per-host `bitsin`, `bitsout`, as text [P3]                                | Unverified                           |
| Interface byte counters | Not in [U1]; device uplink rates only                | `rx-byte`, `tx-byte` [M2]                                                         | `get_interface_statistics` [O2]; response fields unverified                 | `bytesin`, `bytesout` [P3]; whether they are running totals is unverified             | `ifHCInOctets`, `ifHCOutOctets` [S1] |
| DHCP leases             | Not in [U1]                                          | `/ip/dhcp-server/lease` [M4]                                                      | Kea: `leases4/search`, `leases6/search` [O3]; other DHCP servers unverified | `/services/dhcp/leases` [P3]                                                          | Unverified                           |
| Infrastructure state    | Adopted devices with `state` [U1]                    | `/system/resource` [M1]                                                           | Interface overview [O4]; response fields unverified                         | `/system/status` [P3]                                                                 | `ifOperStatus` [S1]                  |

pfSense CE has no column above: Netgate documents Nexus and its API for Plus 25.07 and later [P1], and
no official general-purpose API for CE was found. Its documented path is SNMP [P5], [P7].

## Access, fit and cost

| Question                      | UniFi Network (local)                                                                                                                         | MikroTik RouterOS                                                                            | OPNsense                                                                              | pfSense Plus (Nexus)                                                                              | pfSense CE          | SNMP                                                          |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------------- |
| Document version read         | Network API 11.1.65 [U1]; minimum application version unverified                                                                              | Manual labelled 7.26 [M1]                                                                    | Unversioned docs [O1]–[O4]; ACL and controllers at 26.7.11 [O5], [O6]                 | OpenAPI "1.0", last changed 2026-05-25 [P3]                                                       | Docs "latest" [P5]  | RFC 2863, 3414, 3826 [S1]–[S3]                                |
| Release on the consulted date | Unverified                                                                                                                                    | 7.25.3 stable, 7.24.8 long-term [M7]                                                         | 26.7.11 [O7]                                                                          | 26.07.2 [P4]                                                                                      | 2.9.2 [P4]          | Not applicable: a protocol [S1]                               |
| Authentication                | `X-API-KEY` [U2]                                                                                                                              | HTTP Basic [M1]                                                                              | API key and secret as HTTP Basic [O1]                                                 | `POST /login` with base64 fields returns a token [P3]; how to send it is not in the spec          | No API found [P1]   | SNMPv3 users [S2]; v1/v2c community strings [M10], [P5], [U4] |
| Read-only credential          | The spec mentions "read-only API keys" [U1]; **how to create one is unverified**                                                              | Group `read,api,rest-api` [M1], [M6]; whether `sensitive` hides a needed field is unverified | Per-page privileges; narrow for statistics, **not for leases** (see below) [O5], [O6] | `mim_read_…` groups allow `GET` only [P2]                                                         | Read community [P5] | Per vendor [M10], [O11], [U4], [P5]                           |
| Fits Homora's transport       | Yes: `GET` with `x-api-key` [H1]                                                                                                              | Yes: `GET` with Basic, in a code adapter [H1], [H4]                                          | Yes: `GET` with Basic [H1]                                                            | **No**: the login needs base64 values, which the session login does not produce [H4]              | No API found [P1]   | **No**: UDP, a new transport [H1]                             |
| Licence or fee                | API fee unverified                                                                                                                            | API fee unverified. Hardware includes a licence [M9]; CHR free to US$250 [M8]                | Community download lists no price [O9]; Business Edition €149 a year [O10]            | TAC Lite US$129, Pro US$399, Enterprise US$799 a year; Lite included with Netgate appliances [P6] | No charge [P6]      | Protocol and equipment fees unverified                        |
| Hardware for a pilot          | Cloud Gateway Ultra US$129 and U7 Lite US$99, US store, before surcharge [U5], [U6]; self-hosted UniFi OS Server unverified for this use [U7] | hAP ax² US$156 suggested [M9]                                                                | Unverified                                                                            | Appliance prices unverified                                                                       | Unverified          | Unverified; depends on the device                             |
| Documented limits             | Page size up to 200 [U1]; local rate limit unverified                                                                                         | 60 s per command; one user's requests run one at a time [M1]                                 | Unverified                                                                            | Unverified                                                                                        | Unverified          | Unverified                                                    |

Homora also caps a response at 2,000,000 bytes and sends credentials only over HTTPS [H1].

### Least privilege, where it decides

- **UniFi.** The cloud connector, which forwards to a console, states that one grant covers reads and
  writes and that it has no read-only mode [U3]. The same file also describes `read` or `full` grants per
  surface for "v2" keys, so whether a read-only connector key can be issued is unverified. Either way, a
  pilot must use the local API and first show that the key it creates cannot write. The Network API
  includes actions that adopt, remove and restart devices [U1].
- **OPNsense.** The privilege for interface statistics lists only statistics paths, and ARP and NDP
  have their own [O5]. Reading Kea leases needs "Services: DHCP: Kea(v4)", which also covers DHCP
  configuration and service control [O6]. The interface overview privilege covers a `reload_interface`
  `POST` [O4], [O8]. The ACL files read show no read-only way to get leases on 26.7.11.
- **RouterOS.** Do not use the built-in `read` group: the default groups include `reboot` and
  `sensitive` [M1].
- **SNMP.** A RouterOS community with write access can run scripts and reboot the router [M10].
  OPNsense's plugin has a per-user read-write flag, off by default [O11]. UniFi offers v1/v2c or v3 with
  SHA and AES-128, and USW Flex and Ultra switches do not support SNMP [U4]. pfSense's built-in daemon
  page documents only a community string [P5]; the `net-snmp` package adds SNMPv3 [P7].

## DNS and VPN complements

These already exist in Homora as summaries. **None supplies access points, band, signal or leases**, and
this decision opens no DNS or VPN work. Individual queries or peers would fall under
[ADR 0073](decisions/0073-network-observations.md).

| Integration  | Homora reads today [H5]                | Upstream reference checked                                                        | Least privilege                                                              | Cost       |
| ------------ | -------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------- |
| Pi-hole v6   | Query summary and blocking state       | FTL statistics spec on `master`; latest release v6.9.1 [D1]                       | Application password; what else it may do is unverified                      | Unverified |
| AdGuard Home | Service status, protection and version | OpenAPI `info.version` 1.0.0 on `master`, Basic auth [D2]                         | No read-only role assumed [H5]                                               | Unverified |
| Cloudflare   | Zone counts                            | List Zones accepts "Zone Read" [D3]                                               | Token with Zone Read only [D3]                                               | Unverified |
| Tailscale    | Device counts                          | API access tokens have full permission; trust credentials give finer control [D4] | Scoped access through trust credentials is unverified with this adapter [D4] | Unverified |
| NetBird      | Peer counts                            | `GET /api/peers` [D5]                                                             | No read-only token documented in Homora's notes [H5]; unverified upstream    | Unverified |

## Why not the others first

| Candidate    | What a pilot would add                          | What holds it back                                                                        |
| ------------ | ----------------------------------------------- | ----------------------------------------------------------------------------------------- |
| UniFi        | Devices, clients and their uplink               | No client band or signal, no byte counters [U1]; read-only key not established            |
| OPNsense     | Traffic history; leases with a broad credential | No Wi-Fi data [O2]; leases need a privilege that can change DHCP [O6]                     |
| pfSense Plus | Counters and leases                             | Needs a change to the session login [P3], [H4]; no Wi-Fi client data found                |
| pfSense CE   | Counters over SNMP                              | No API found; new transport                                                               |
| SNMP         | Counters across many vendors                    | New UDP transport and MIB handling; clients and radios are vendor-specific and unverified |

## Validating the pilot

This was the plan. A virtual router, console and firewall were used; the hardware part was not done. Development starts with synthetic fixtures written from
[M1]–[M4] and labelled as hand-written.

### Authorized environment

- Equipment the maintainer owns or has written permission to use, on an isolated lab network, not the
  home or work network in daily use. A RouterOS router with the `wifi` package and test clients that
  belong to the maintainer.
- RouterOS stable and long-term on the day of the test, recorded by exact version.
- A user in a group with only `read,api,rest-api`; `www-ssl` with a private CA whose certificate names
  the address, `tls-version=only-1.2`, `available-from` limited to the Homora host, and REST over plain
  HTTP off [M1].
- A free CHR virtual machine can check menus that need no radio [M8]. It cannot validate Wi-Fi fields,
  since a virtual machine has no MikroTik radio.

### Contract tests

Automated, against a mocked transport, with a fixture per RouterOS version once recorded:

| Area     | Must hold                                                                                                               |
| -------- | ----------------------------------------------------------------------------------------------------------------------- |
| Requests | Only the listed menus, only `GET`, each with `.proplist`; `ssid`, `dhcp-hostname` and EAP fields are never asked for    |
| Consent  | With individual collection off, the registration table and the leases are not requested                                 |
| Parsing  | Values arrive as strings; a measured `0` stays `0`; a missing field is unknown; a multi-link client's bands are handled |
| Presence | A lease alone never marks a client online; an absent client gets no inferred state                                      |
| Gaps     | No `wifi` menu reports unsupported, not zero clients; `wireless` is told apart from `wifi` [M5]                         |
| Counters | A router restart, a counter reset and a replaced interface produce no traffic, using `compareNetworkCounters`           |
| Failures | Wrong password, missing policy, unknown CA, wrong certificate name, timeout and a body over 2 MB each fail closed       |
| Leakage  | No MAC, address, hostname or credential in logs, MCP, public status, widgets or device payloads                         |

### Live checks and evidence per version

Compare with the router's own console: client count, each client's interface, band and signal, and
counter deltas across a known transfer and a reboot. From outside Homora, try to change, delete and
reboot with the monitoring user and record each refusal. Also record which `POST` commands the user can
still run.

Keep one record per RouterOS version, without personal data:

| RouterOS and channel | Board and Wi-Fi package | Date | Homora commit | Check | Result (pass, fail, not observed) |
| -------------------- | ----------------------- | ---- | ------------- | ----- | --------------------------------- |

Recorded fixtures replace MAC and IP addresses, hostnames, SSIDs and identities before they enter the
repository. A version with no record stays **unvalidated**. Until the first record exists, the
integration reference says "implemented, unvalidated", and neither the README nor the catalog promises
compatibility.

## Decisions taken

On 2026-12-26 the maintainer decided:

1. **MikroTik** over REST, as recommended.
2. **UniFi** over the official local API, plus an optional read of two undocumented paths with the same key
   ([ADR 0084](decisions/0084-unifi-internal-read.md)).
3. **OPNsense** for counters and neighbours, plus optional Kea leases with a warning that their privilege can
   also change DHCP ([ADR 0085](decisions/0085-opnsense-dhcp-lease-privilege.md)).
4. **Validation on virtual software only.** No RouterOS, UniFi or OPNsense hardware is available, so radios,
   real clients and signal remain unvalidated.

## Sources

All consulted 2026-12-24. Versions are given in the tables where the document states one. U4 and U7
were read through the help centre's article API, because the pages refuse automated requests.

**UniFi**

- U1: [Network API 11.1.65, OpenAPI][U1]
- U2: [developer.ui.com index for agents (`llms.txt`)][U2]
- U3: [Site Manager API 1.0.0, OpenAPI][U3]
- U4: [SNMP Monitoring in UniFi Network][U4] (edited 2025-12-03)
- U5: [Ubiquiti US store, cloud gateways][U5]
- U6: [Ubiquiti US store, Wi-Fi][U6]
- U7: [Self-Hosting UniFi][U7] (updated 2026-12-10)

**MikroTik**

- M1: [REST API][M1]
- M2: [CLI reference, interface][M2]
- M3: [CLI reference, wifi registration table][M3]
- M4: [CLI reference, DHCP server lease][M4]
- M5: [CLI reference, wireless (the older package)][M5]
- M6: [CLI reference, user group][M6]
- M7: newest [stable][M7] and [long-term][M7b] version files
- M8: [CHR licensing][M8]
- M9: [hAP ax² product page][M9]
- M10: [SNMP][M10]

**OPNsense**

- O1: [Use the API][O1]
- O2: [API reference, diagnostics][O2]
- O3: [Kea lease controller, 26.7.11][O3], with the [API reference for Kea][O3b]
- O4: [API reference, interfaces][O4]
- O5: [Diagnostics ACL, 26.7.11][O5]
- O6: [Kea ACL, 26.7.11][O6]
- O7: [26.7 series release notes][O7]
- O8: [Core ACL, 26.7.11][O8]
- O9: [Get started (download)][O9]
- O10: [Business Edition, shop][O10]
- O11: [net-snmp plugin user model, 26.7][O11]

**pfSense**

- P1: [Netgate Nexus][P1]
- P2: [Nexus authentication and authorization][P2]
- P3: [Netgate's Nexus OpenAPI file][P3]
- P4: [Versions of pfSense software][P4]
- P5: [SNMP daemon][P5]
- P6: [Software types and subscriptions][P6]
- P7: [Package list][P7]

**Standards**

- S1: [RFC 2863, IF-MIB][S1]
- S2: [RFC 3414, User-based Security Model][S2]
- S3: [RFC 3826, AES in the User-based Security Model][S3]

**DNS and VPN**

- D1: [Pi-hole FTL statistics spec][D1] and [releases][D1b]
- D2: [AdGuard Home OpenAPI][D2]
- D3: [Cloudflare, List Zones][D3]
- D4: [Tailscale API][D4]
- D5: [NetBird peers API][D5]

**This repository**

- H1: `packages/checks/src/network-request.ts` (allowed headers, response limit, TLS) and
  `apps/backend/src/modules/integrations/integration-transport.ts`
- H2: [integration reference](integrations.md#openwrt)
- H3: `packages/integrations/src/backend.ts`
- H4: [ADR 0018](decisions/0018-integration-session-auth.md), [ADR 0028](decisions/0028-session-auth-client-credentials.md)
  and the [integration SDK guide](adapters.md)
- H5: [integration reference](integrations.md)

[U1]: https://developer.ui.com/network/v11.1.65/openapi.json
[U2]: https://developer.ui.com/llms.txt
[U3]: https://developer.ui.com/site-manager/v1.0.0/openapi.json
[U4]: https://help.ui.com/hc/en-us/articles/33502980942615-SNMP-Monitoring-in-UniFi-Network
[U5]: https://store.ui.com/us/en/category/all-cloud-gateways
[U6]: https://store.ui.com/us/en/category/all-wifi
[U7]: https://help.ui.com/hc/en-us/articles/34210126298775
[M1]: https://manual.mikrotik.com/docs/developer-guides/rest-api/
[M2]: https://manual.mikrotik.com/docs/cli-reference/interface/
[M3]: https://manual.mikrotik.com/docs/cli-reference/interface/wifi/registration-table/
[M4]: https://manual.mikrotik.com/docs/cli-reference/ip/dhcp-server/lease/
[M5]: https://manual.mikrotik.com/docs/cli-reference/interface/wireless/
[M6]: https://manual.mikrotik.com/docs/cli-reference/user/group/
[M7]: https://upgrade.mikrotik.com/routeros/NEWESTa7.stable
[M7b]: https://upgrade.mikrotik.com/routeros/NEWESTa7.long-term
[M8]: https://manual.mikrotik.com/docs/getting-started/routeros-licensing/chr/chr-licensing/
[M9]: https://mikrotik.com/product/hap_ax2
[M10]: https://manual.mikrotik.com/docs/diagnostics-monitoring-and-troubleshooting/snmp/
[O1]: https://docs.opnsense.org/development/how-tos/api.html
[O2]: https://docs.opnsense.org/development/api/core/diagnostics.html
[O3]: https://github.com/opnsense/core/blob/26.7.11/src/opnsense/mvc/app/controllers/OPNsense/Kea/Api/LeasesController.php
[O3b]: https://docs.opnsense.org/development/api/core/kea.html
[O4]: https://docs.opnsense.org/development/api/core/interfaces.html
[O5]: https://github.com/opnsense/core/blob/26.7.11/src/opnsense/mvc/app/models/OPNsense/Diagnostics/ACL/ACL.xml
[O6]: https://github.com/opnsense/core/blob/26.7.11/src/opnsense/mvc/app/models/OPNsense/Kea/ACL/ACL.xml
[O7]: https://docs.opnsense.org/releases/CE_26.7.html
[O8]: https://github.com/opnsense/core/blob/26.7.11/src/opnsense/mvc/app/models/OPNsense/Core/ACL/ACL.xml
[O9]: https://opnsense.org/get-started/
[O10]: https://shop.opnsense.com/product/opnsense-business-edition/
[O11]: https://github.com/opnsense/plugins/blob/26.7/net-mgmt/net-snmp/src/opnsense/mvc/app/models/OPNsense/Netsnmp/User.xml
[P1]: https://docs.netgate.com/pfsense/en/latest/nexus/index.html
[P2]: https://docs.netgate.com/pfsense/en/latest/nexus/auth.html
[P3]: https://github.com/Netgate/pfsense-api/blob/main/pfapi_openapi.yml
[P4]: https://docs.netgate.com/pfsense/en/latest/releases/versions.html
[P5]: https://docs.netgate.com/pfsense/en/latest/services/snmp.html
[P6]: https://www.netgate.com/pfsense-plus-software/software-types
[P7]: https://docs.netgate.com/pfsense/en/latest/packages/list.html
[S1]: https://www.rfc-editor.org/rfc/rfc2863.txt
[S2]: https://www.rfc-editor.org/rfc/rfc3414.txt
[S3]: https://www.rfc-editor.org/rfc/rfc3826.txt
[D1]: https://github.com/pi-hole/FTL/blob/master/src/api/docs/content/specs/stats.yaml
[D1b]: https://github.com/pi-hole/FTL/releases
[D2]: https://github.com/AdguardTeam/AdGuardHome/blob/master/openapi/openapi.yaml
[D3]: https://developers.cloudflare.com/api/resources/zones/methods/list/
[D4]: https://tailscale.com/kb/1101/api
[D5]: https://docs.netbird.io/api/resources/peers
