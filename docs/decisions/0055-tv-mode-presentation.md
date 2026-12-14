# ADR 0055: TV Mode is a browser presentation of a signed-in session

Status: accepted.

A wall display needs rotation, its own preferences and restraint about what it shows. A paired
read-only device, new token kinds, server-side profiles and remote control were considered and left
out: each widens what the server trusts, and the first version can be useful without them.

TV Mode is the `/tv` route of the web application. It uses the administrator's session and the
existing read routes, and writes nothing to Homora. Presentation privacy is therefore a filter on
what is drawn, not an authorization boundary, and the interface and documentation say so.

Profiles and the schedule are stored in the browser, versioned, under a key made of the installation
ID and the account ID. `GET /api/account/identity` returns both; the installation ID is a random
value kept in `app_settings` on first use, so no schema migration is needed. A restored backup keeps
it and a new database gets another one. Export files carry settings and reference names only.

Every screen, preview, interruption and label draws from one projection of the server's data
(`features/workspace/tv/privacy.ts`), so what a profile hides never reaches the page. Widgets are
classified in `widget-policy.ts`, and a kind it does not know is hidden until it is chosen in
Technical mode. A new widget that may be shown in Shared mode has to be added there.

Freshness is decided by the display: figures older than 90 seconds are marked stale, and incidents
start or recover only from a fresh read.
