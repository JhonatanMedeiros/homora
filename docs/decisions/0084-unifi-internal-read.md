# ADR 0084: Optional internal reads for UniFi counters

**Status:** Accepted on 2026-12-26. Option A is implemented. On the same day it was read against
virtual UniFi OS Server 6.0.24 with Network 10.6.109, no adopted devices and no hardware. Option B
will not be done. The official local integration API remains the base
([integration reference](../integrations.md#unifi-network)).

## Context

The official operations Homora calls do not report band, signal, bytes per client or interface
counters. The maintainer still wants those, as an optional internal read, knowing the classic
Network API is not the documented integration API and can change or disappear.

The switch is the generic boolean connection field. On UniFi it is `internalRead`, off unless the
stored value is exactly `true`. Until it is on, none of the paths below are called.

## Recommendation

Use **option A**: the same `X-API-KEY` already stored for the official API, on a closed set of
undocumented GET paths. A failure of those paths must not fail or clear the official summary.
The maintainer accepted this option on 2026-12-26. Option B, a local view-only user and a cookie
session, will not be done.

## Option A — the same API key

### Evidence, and how strong it is

No Ubiquiti document says the integration key authorizes `/proxy/network/api/...`. What existed in
public when this decision was taken is mixed, and Homora had not tried it yet. The virtual check
below is what was tried afterwards.

- [LayerTM/unifi-ucg-fiber-ha `docs/API.md`](https://github.com/LayerTM/unifi-ucg-fiber-ha/blob/main/docs/API.md),
  read 2026-12-26, says the classic API under `/proxy/network/api/...` answered either `X-API-Key`
  or a local-account session (CSRF plus a `TOKEN` cookie) on one UCG-Fiber (`UDMA6A8`), UniFi OS
  `6.1.12.37517` (release candidate), UniFi Network `11.1.65` (release candidate). The same note
  says a key limited to the Integration API needs the local account instead, and that an API key
  is not read-only because `POST .../cmd/devmgr` can succeed. `{site}` there is the internal site
  name, usually `default`, which is the official site field `internalReference`, not the
  integration UUID. `GET .../stat/device` is described with `wanN.rx_bytes` and `tx_bytes`. This is
  one hardware report from one project, not a Ubiquiti guarantee.
- [Art-of-WiFi/UniFi-API-client](https://github.com/Art-of-WiFi/UniFi-API-client/blob/main/API_REFERENCE.md)
  says `set_api_key()` replaces username and password for its client, including the classic stat
  calls, on UniFi OS. That is the library author's claim. The documented example is not a recording
  of `stat/sta`.
- [kjmagnan1s/unifi-agent `docs/API_REFERENCE.md`](https://github.com/kjmagnan1s/unifi-agent/blob/main/docs/API_REFERENCE.md)
  still labels the classic API as cookie plus CSRF and the Integration API as `X-API-KEY`, and its
  verdict is "No, not reliably." It lists `GET /stat/sta` against `GET /v1/sites/{siteId}/clients`,
  and a classic query
  `/stat/sta?_limit=50&_sort=-last_seen&attrs=mac,hostname,ip,signal,tx_bytes,rx_bytes`. It also
  leaves "does the key work on a classic GET?" as an open question. That attribute list is a
  third-party example, not a schema Homora has seen.
- [Crosstalk-Solutions/unifi-toolkit](https://github.com/Crosstalk-Solutions/unifi-toolkit/blob/main/shared/unifi_client.py)
  reads `GET /proxy/network/api/s/{site}/stat/sta` and `stat/device` with a session client. That
  does not show that the integration key works.

Strength: **weak to moderate, and contradictory.** One project reports success on one console and
also warns that some keys do not leave the Integration API. Another project says not to depend on
the key. Nothing official confirms it. The useful part of option A is that a refusal is cheap: the
official summary keeps working, and no second login is attempted.

### Closed set

Only when the generic boolean is on, and only these two GETs:

- `GET /proxy/network/api/s/{site}/stat/sta` — per-client signal and bytes, individual data
- `GET /proxy/network/api/s/{site}/stat/device` — interface counters on the device, not per client

`{site}` is that site's `internalReference` from the official site list. It must be a strict token
with no slash, query or encoding. It is not the integration site UUID. No other classic path. No
`POST`, including `cmd/devmgr`. No hotspot. No `statistics/latest` used as a counter. No
`/api/system`, `stat/health`, `stat/sysinfo` or speed-test history: they are outside this question.

`stat/sta` is individual data. Read it only with the connection's existing consent and with the
generic boolean on. Never put it in the cached summary, logs, MCP or the public status page.
`stat/device` counters are interfaces. A radio rate or an access-point channel is not the radio
band and not a client's signal. Missing fields stay null, not zero. A measured zero stays zero.
Pagination (`_limit` and `_start`) is bounded the same way as the official pages. Unknown JSON is
ignored. An HTML body, a 302, or a shape that is not the expected object marks the internal
section unavailable. A 401 or 403 on these paths is the same: the internal read is unavailable. It
must not fail the official summary, clear it, or be shown as a rejected API key.

## What was implemented

The field `internalRead` is off by default. Its help and warning, in English and pt-BR, say that
the paths are not documented by Ubiquiti, that an update can remove them, and that the key may be
allowed to change settings although Homora only sends GET. With the field off, neither classic
path is requested. Interface counters then report that they are not supported until the field is
turned on: that is a status, not a failed attempt and not a zero sample, and it does not pause
the official connection.

With the field on, the only classic requests are the two GETs above. `stat/sta` also requires the
existing individual consent and is not part of the cached summary. Clients and presence still come
from the official list. A station is joined by MAC and may add band and signal. Band is only the
exact radio tokens `ng` (2.4), `na` (5) and `6e` (6), from the third-party notes cited above and
from the Art-of-WiFi sample that uses `radio: "na"`. `ax`, a channel and a missing radio stay
unknown. Signal is the integer `signal` field only when it falls between -120 and 0, which matches
a dBm reading in Ubiquiti's own Wi-Fi troubleshooting guidance and the sample value -61. `rssi` is
not used. A wired station (`is_wired: true`) adds neither.

Client `tx_bytes` and `rx_bytes` stay unknown. The cited samples and the Terraform provider's
"bytes received" / "bytes transmitted" do not say whether that is the client's side or the access
point's. unpoller issue 897 reports that those two counters do not match the UniFi UI. Homora
does not guess that one of them is download.

`stat/device` contributes only `wan1`..`wan6` rows that have both `rx_bytes` and `tx_bytes`. Each
WAN is its own interface. The stored device id is the official device UUID plus the wan name, so
a port table, an uplink and a second gateway are not added to it, and the MAC is not kept. A
measured zero stays zero. A WAN missing either counter is skipped. Uptime is the gateway's whole
`uptime` only when one device contributed; otherwise it stays unknown and no rate is invented.
An empty result is not stored as zero.

A refusal, a redirect, HTML or a different shape on either classic path drops the internal part
only. Clients gain a visible gap (`measures-unavailable`) and keep the official list; that gap
does not freeze presence. Counters are unavailable for that read. Neither case is shown as a
rejected API key, and neither pauses the official connection. A 401 on the official integration
API still is.

The shapes used to implement this were the third-party notes, marked as hand-written fixtures, not
a recording. The empty list below was later read from virtual software. Stations, signal, band and
byte counters were not present there, so those fixture rows are still not a recording.

## Option B — a local view-only user

A local account that can only view, with `POST /api/auth/login` and a cookie session, will not be
built. It was the fallback if the key could not leave the Integration API. The maintainer chose
option A instead. The cost, recorded so it is not rebuilt by accident, is a
second credential, a login the current session profile cannot express, and a lockout the API key
does not risk.

[ADR 0018](0018-integration-session-auth.md) and [ADR 0071](0071-integration-session-cookie.md) do
not cover it:

- **Second secret.** A connection already has one `secret` and one `tokenId`. The secret is the API
  key. `tokenId` is an identity slot (the Omada client id, the Proxmox token id), not a password.
  A view-only password does not fit either field. Adding one is a connection-model change, with a
  second value to store, rotate and keep out of logs.
- **CSRF.** The classic login, as described by the same third-party notes, returns a `TOKEN` cookie
  and requires `X-CSRF-Token` on later writes; some notes say GET needs only the cookie. ADR 0071
  captures one named cookie and sends it back as that cookie. `x-csrf-token` is not an allowed
  session header: the host's named-header allow-list is `x-ftl-sid` and `x-api-key`. ADR 0018
  `sendAs` is a closed set. A CSRF header would be a new header review, which this proposal does
  not grant.
- **Login limit.** ADR 0018 deduplicates logins, retries an expired session once and backs off
  failed authentication. It has no remote logout. ADR 0071 leaves several cookies, CSRF tokens,
  form-encoded login, cookies renewed by later reads and remote logout as **not decided**.
  Third-party reports describe UniFi OS answering `POST /api/auth/login` with 429
  `AUTHENTICATION_FAILED_LIMIT_REACHED` and a lockout of minutes to about half an hour, triggered
  by frequency, not only by a wrong password. A locked local user can also lock the person out of
  the console UI. Homora has not measured that limit.

Option B will not be built. The notes above are the cost of that design, kept so it is not started
later by mistake. The official API key remains the only credential.

## Versions

On 2026-12-26 both classic GETs were read on virtual UniFi OS Server 6.0.24 (ucore 6.0.132) with
Network 10.6.109. No hardware was used, and no device was adopted. The public report cited above
remains a different pair: Network `11.1.65` and UniFi OS `6.1.12.37517` on one UCG-Fiber. No
minimum Network version is documented for `stat/sta` or `stat/device`. A change of shape is an
unavailable internal section, not a guess and not a failure of the official read.

## Virtual check (2026-12-26)

The same integration key was accepted on both classic GETs. For the site `default`,
`GET /proxy/network/api/s/default/stat/sta` and `stat/device` returned HTTP 200
`{"meta":{"rc":"ok"},"data":[]}`. That empty device list is a successful counter read with no
interfaces, not a stored zero and not a failed attempt. Devices that publish no WAN counter stay
unavailable. A missing or wrong key on those paths returned HTTP 401
`{"error":{"code":401,"message":"Unauthorized"}}`, the console gateway, not `meta.rc`. A classic
site name that does not exist returned HTTP 401
`{"meta":{"rc":"error","msg":"api.err.NoSiteContext"},"data":[]}`. Homora treats that non-200 as an
unavailable internal section. The official summary kept working.

The summary itself does not call these paths. With the switch off, the Network access log showed
only the official integration paths. With the switch on, `stat/sta` ran only after individual
consent, and `stat/device` only after traffic recording was turned on. The access log records the
paths after the OS proxy strips `/proxy/network`. A wrong CA failed the connection test. After the
console service restarted, the next successful read returned the same empty official summary. A
standalone Network Application was not tested. No station, signal, band or byte counter was
present.

## Risks

| Risk                                             | What to do if this is built                                                                             |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| The key can change settings on classic paths     | Send only the two GETs. Never send `cmd/devmgr` or any other write.                                     |
| The key is refused on classic paths              | Mark the internal section unavailable. Keep the official summary.                                       |
| HTML or a redirect while the Network app is down | Treat 302 and an HTML 200 as unavailable, not as a rejected key.                                        |
| `stat/sta` identifies clients                    | Require the existing consent and the generic boolean. Do not cache it in the summary.                   |
| Field names move                                 | Ignore unknown JSON. Leave missing measures null. Do not derive one measure from another.               |
| A long client list                               | Bound `_limit` and `_start` the same way the official pages are bounded, and say when the list was cut. |
| Option B locks the console account               | Do not log in. Option B will not be built.                                                              |
