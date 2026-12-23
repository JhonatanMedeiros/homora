# 0006 — Public read-only status page

**Status:** Accepted

Recorded retroactively on 2026-11-12 from the implementation logs.

## Context

Sharing service status previously required a screenshot or access to the
signed-in dashboard. Issue #63 requested a read-only page with explicit consent
for each service and a minimal anonymous response.

## Decision

The page is disabled by default. `GET /api/public/status` was the original anonymous
API path: the authentication hook allows the exact path and GET only. It returns
404 when disabled or when no services are public. `services.is_public` defaults
to false; an administrator opts each service in.

Limit requests to 60 per minute per client IP and cache the response for 15
seconds. The response contains a configured title and optional description,
and for each public service only name, category, status, `checkedAt`, 24-hour
uptime and hourly bars. It excludes service URLs, hosts, descriptions, latency
and internal IDs. The configured page description is intentionally public.

Only authenticated, audited endpoints change visibility. It is outside
`ServiceInput`, so imports, exports, agent proposals and MCP cannot change it;
MCP exposes the global enabled state read-only.

## Amendment: operator-written incident updates (2026-12-02)

[ADR 0044](0044-incident-updates-and-manual-incidents.md) lets people write updates on
incidents. An update marked public is published deliberately, like the page description: the
payload lists, for each incident, up to 10 public updates with phase, time, edit time and message,
and whether a person reported the incident. Private updates, their authors and internal ids never
appear, and monitor reasons and HTTP codes stay private. A reported incident appears only when its
monitor is public and it has at least one public update. Writing an update drops the 15-second
cache.

## Alternatives and consequences

Issue #63 proposed either no-store or a short cache; the implementation uses a
15-second cache, so visitors can see a short-lived stale result. The in-memory
rate limit is per backend process. A gateway such as Cloudflare Access needs a
separate hostname or bypass for the public paths.

Rationale not documented; maintainer to confirm: why the 60-request limit and
15-second cache were selected.

## Validation required

The public-status log records `pnpm check` and backend tests for the default,
privacy, authorization, auditing, rate limit and exact-path allowlist. The UI
was not manually exercised in a browser, and a real Cloudflare Access hostname
was not validated. The later title and description UI was also not browser
reviewed.

## Amendment: status badges

`GET /api/public/badge/:slug.svg` is a second anonymous GET route. Each public monitor has an
opaque random slug, independent of its internal ID. A badge contains only the monitor name and
coarse state. Disabled pages, private monitors and unknown slugs return the same 404 body. The
route uses the public status rate limit and 15-second cache; existing framing policies remain in
force. Administrators can copy Markdown and HTML snippets from the public status settings.
