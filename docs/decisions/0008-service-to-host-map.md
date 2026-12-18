# 0008 — Service-to-host map

**Status:** Accepted (all five phases of issue #96 implemented)

## Context

Homora shows Proxmox only as aggregate numbers. Issue #96 asks to show where each
service runs and what is affected when that machine stops, in five phases (link and
Host view, impact, evidence-based suggestions, read-only Map, Map editing and
dependencies). The map manages only Homora's own data and never writes to Proxmox.

## Decision

- **Link model.** A card has an optional link to a guest: `host_connection_id`
  (an `integration_instances` row of type `proxmox`, `ON DELETE SET NULL`), `host_node`,
  `host_vmid`, `host_type` (`qemu` | `lxc`). The four columns are nullable and added by
  migration `0020`. Only ids are stored; guest names are resolved at read time from the
  inventory, so renames follow. A guest that no longer exists shows "Host not found"; an
  unreadable inventory shows "Host unavailable", never "offline".
- **No name-only inference.** A link is created only by an explicit user action. Later
  suggestions (phase 3) require at least two independent signals for "Strong" and one
  for "Medium"; a name match never counts and only offers manual linking.
- **Inventory privacy.** `GET /api/connections/:id/guests` returns node and guest names
  and ids. It lives under `/api/`, so it requires a web session; it is not part of the
  public status page, is not logged, and is not exposed through MCP in phase 1 (no MCP
  scope covers inventory names; the card read/write tools keep returning the card
  without the link, and agent proposals reject a `host` field, so only a human links).
  The existing aggregate summary (`proxmox-summary.ts`) is unchanged; the detailed read
  is a sibling module (`proxmox-inventory.ts`) over the same read-only
  `/cluster/resources` call, cached 30 s per connection like the summary.
- **Read-only.** No new Proxmox endpoint is called and no write is added.
- **Audit.** Linking and unlinking through the dedicated endpoint are audited
  (`service-host-link`, `service-host-unlink`) with only the card id as detail.

### Evidence-based suggestions (phase 3)

- `host-suggestions.ts` ranks candidates with a pure function. Signals are independent kinds of evidence: a card address is set in the guest configuration (`config-address`: LXC `netN ip=`, VM cloud-init `ipconfigN ip=`), reported by the QEMU guest agent (`guest-agent`), or reported by a Docker discovery source the user tied to the guest (`docker-source`). **Strong** needs two or more different kinds, **Medium** one, and without evidence only manual linking is offered. Names are never evidence. If several guests tie for the best signal count the card is flagged ambiguous and a tied Strong is reduced to Medium.
- Card addresses are the primary URL plus each extra link, at most `SERVICE_LINKS_MAX`, deduplicated. The same address on the URL and a link counts once, and the primary URL is recorded as the origin. Each address evidence names that origin (the primary URL or the link label) so the suggestion and the proposal diff say which address matched. An IP literal is used as written and does not consult `allowPrivate`. A hostname is resolved through `authorizeDestination` with the card's own `allowPrivate`; a private result without that authorization, a failed lookup, or an unparseable link yields no signal from that address and does not drop the others. Lookups are DNS only, cached for the listing by hostname and `allowPrivate`, and nothing connects to the card.
- Guest addresses come from read-only `GET .../{lxc|qemu}/{vmid}/config` and, for running VMs, `GET .../agent/network-get-interfaces`, with at most 4 concurrent requests, 200 guests and a 5-minute cache. A refused or failing call just means no address from that source.
- Dismissals are stored per card and guest (`host_suggestion_dismissals`, migration `0021`, cascade on card or connection delete). Accept is the ordinary link write; Undo unlinks or clears the dismissal.
- Agents get two MCP scopes, `hosts:read` (suggestions, which include guest names) and `hosts:propose`. `propose_host_link` recomputes the evidence on the server (the agent cannot supply it), refuses a pair without evidence, and creates a `host-link` proposal through the existing managed-proposal flow (same diff, approval, expiry, staleness hash and audit entries). `managedSnapshot` now includes the host columns, so a pending proposal of any kind becomes stale if a link changes first.

### Map (phase 4)

- **Library choice: no map library.** `@xyflow/react` was evaluated against a small custom layout and not adopted. Its strengths are free-form graphs, edges and dragging nodes, none of which the read-only, automatically laid-out map needs, and it would add a runtime dependency (plus its own stylesheet and ARIA model) for what is a set of nested boxes. The custom layout is `lib/map-layout.ts`, a pure deterministic function (nodes as containers, guests inside, services as labels, "host not found", "host unavailable" and "not linked" as their own containers, wrapped in rows). Phase 5 drag-to-link needs only drop targets on guests, which plain DOM provides; revisit the choice if edges between services (dependencies) turn out to need routing.
- The map renders absolutely positioned HTML (not canvas or SVG) inside a native scrolling viewport, scaled with a CSS transform (zoom 0.6 to 1.2). Native scrolling gives touch, wheel, scrollbar and keyboard-focus panning; mouse drag is added on top. Nothing animates, and recentering uses `behavior: 'auto'` under `prefers-reduced-motion`.
- The DOM order, hence keyboard focus order, is the Host view order (tested against `buildHostView`). Every control on the map (select, "Open card on Home", "Change host", zoom, fit, reset, refresh, "List view") is a real button, and state is written as text (Offline, Host offline...), never only color. Under 768 px the map shows the notice with "Use the host list" as the primary action; "Open the map anyway" shows the same read-only, pannable map.

### Map editing and dependencies (phase 5)

- **Edits are Homora data only.** Dragging an unlinked service onto a guest calls the same `PUT /api/services/:id/host` as the form and the suggestions, so a link made on the map is identical to one made anywhere else. The non-drag alternative is the side panel: select the service, then the same "Runs on" chooser (connection, node, search, guest) used by the form; "Unlink host" likewise. Only unlinked services are draggable; a linked one is changed through that chooser. Nothing animates, so `prefers-reduced-motion` needs no special case beyond the phase 4 recentering. Under 768 px the map stays read-only even when opened anyway, and "Change host" opens the form.
- **Dependencies** live in `service_dependencies` (migration `0022`: `service_id` depends on `depends_on_id`, composite primary key, cascade on card delete, a database `CHECK` against self links). The application rejects a new edge that would close a cycle (`409 dependency-cycle`), caps a card at 50 dependencies, and every traversal also keeps a visited set. Endpoints: `GET /api/service-dependencies`, `POST /api/services/:id/dependencies`, `DELETE /api/services/:id/dependencies/:other`; session required, origin check on writes, audit entries `service-dependency-add` and `service-dependency-remove`.
- **Alternatives to dragging and picking:** the service form has a "Depends on" list (shadcn Select plus removable chips) saved with the card; the Host view shows the same "may be affected" text. Everything the Map can do is therefore possible from the list and forms (WCAG 2.2 SC 2.5.7).
- **Impact:** a service that depends, directly or through others, on one that is impaired (host offline, guest stopped or service down) shows "May be affected: depends on X (manual dependency)", and the offline banner adds "N more may be affected through dependencies you recorded". It is always worded as manual and as "may", never as a measured fact, and it never produces "offline".
- **MCP:** read access through `list_service_dependencies` under the existing `services:read` scope (ids and card names only, no inventory data). There is no agent write: dependencies are a human decision in this release.
- **Not carried by export/import,** like the host link.
- **External services (issue #343).** Migration `0051` adds `services.host_external` (`NOT NULL DEFAULT 0`) for a card
  that runs on no guest (a cloud service, a VPN). `PUT /api/services/:id/host` accepts `external` next to `host`:
  `external: true` requires `host: null`, and linking a host clears it. A card marked external is left out of the host
  suggestions and listed under **External** in the Host view and the map. It is not carried by export/import, like the
  host link, and no agent or MCP tool reads or writes it. The inventory also carries optional `metrics` (CPU, memory and
  disk) read from the same `/cluster/resources` call, validated, and left out for an offline node or a stopped guest;
  they reach only the signed-in map, never MCP or the public status page.

### Free arrangement and connecting on the canvas (2026-11-30)

- Users can move **containers** (nodes, groups and the loose boxes), not individual guests or tiles. The automatic layout
  stays the base; saved positions override it (`map-arrange.ts`), and a container without one goes below the arranged
  ones. DOM and focus order do not change.
- Positions are a per-browser preference in `localStorage` (`homora-map-positions-host` and `-group`), so there is no
  migration and they are not exported. Keeping them on the server needs a new decision.
- Dependencies can also be recorded by dragging a tile handle onto another tile. It uses the same endpoint, and
  **Add dependency** remains the keyboard and single-pointer alternative.
- Zoom is 0.35 to 1.6; the map picks 0.6 to 1.2 on its own. Without a host connection it opens grouped by group.
- Still no map library: moving boxes, curved edges and one drag-to-connect gesture remain small in plain DOM and SVG.
  Free movement of single tiles, edge routing around boxes or marquee selection would be reasons to revisit
  `@xyflow/react`.

### Open decisions (defaults taken)

1. DNS resolution as evidence: **implemented as above**, reusing the outbound policy; blocked means absent.
2. Guest-agent addresses: **implemented opportunistically**: the call is attempted with the existing token and the signal is simply absent if Proxmox refuses it. No token privilege is requested or required.
3. Docker discovery cross-reference: the engine supports the signal, but **no source-to-guest association exists in the product yet**, so it is not wired and never contributes. Strong therefore currently means config address plus guest agent on a VM.
4. Last-known state: derive from the live inventory and the monitor, show "unknown" when unreachable (phase 2); no state is stored.

## Alternatives and consequences

Storing guest names was rejected: it goes stale on rename and widens what a database
leak or export reveals. A separate links table was rejected for phase 1 because the
relation is one-to-one with a card and the columns keep reads trivial; the dependency
table in phase 5 is a separate table because it is many-to-many. Configuration
export/import does not carry the link, because connection ids are instance-specific.
