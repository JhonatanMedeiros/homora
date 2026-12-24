---
name: homora-verify
description: Check a change to what Homora does by running it from this checkout and trying to break it. Use before delivering a behavior change to the API, frontend, MCP or monitoring, but not for docs or tests alone.
---

# Homora verify

Tests and `bun run check:changed` do not replace this: here the change is exercised in the running
app. For how screens look use `homora-ui-check`; for the image, nginx, start-up or upgrades use
`homora-e2e`.

## 1. Start this checkout

```sh
bun install --frozen-lockfile
HOMORA_API_PORT=3000 HOMORA_WEB_PORT=5173 bun run --bun turbo dev --filter=@homora/backend --filter=@homora/frontend
```

Run the last one in the background and keep the output. If a port is taken, pick free ones: the
server already there may be another worktree, and checking it proves nothing about your change.
Confirm that yours logged `Homora API listening on port <port>`.

It uses `data/homora-dev.sqlite` with synthetic data. Never point the check at a real installation,
service or credential. `bun run ui:check --url http://localhost:<web port> /` creates the synthetic
account on a fresh database and signs in (see `homora-ui-check`).

## 2. Confirm the change works

State what should happen, then do it as a user or client would: in the browser for a screen, by
HTTP for the API or MCP. Look at the visible result, the server log and, after a reload, what was
stored.

## 3. Try to break it

Use the cases that apply to the change:

- empty, huge, malformed or non-ASCII input;
- the same action twice, or from two tabs;
- leaving halfway: Escape, closing a dialog, reloading during a save;
- the dev server restarted, to read back what was stored;
- no Proxmox, integration or agent configured;
- an external service that is slow, down or returns garbage (synthetic only);
- signed out, or an expired session;
- a database and an export made before the change.

## 4. Report

For each case: what you did, what you expected and what happened. List what you did not check. If
the app did not start, give the error and say the change is not verified. Stop the server you
started. A problem outside the change is reported, not fixed in passing.
