---
description: 'Provider-neutral instructions for building, hosting, verifying and rolling back the static Homora Playground.'
---

# Publishing Homora Playground

Homora Playground is an isolated workspace application (`apps/playground`, package
`@homora/playground`) that builds into a self-contained static directory (`apps/playground/dist/`)
with no backend, no database, no server-side secrets, and no dependency on the shipped Homora Docker
image.

The static artifact works on **any static host or CDN**; `apps/playground/vercel.json` is also
included so deploying directly on Vercel requires no extra build configuration. No deployment
credentials or unverified live URL are stored in this repository.

## 1. Build the static artifact

Use the pinned Node and pnpm versions from `.nvmrc` and `package.json`:

```bash
# Root path deployment (/)
pnpm playground:build

# Subpath deployment (e.g. /homora-demo/)
PLAYGROUND_BASE=/homora-demo/ pnpm playground:build
```

The output directory `apps/playground/dist/` contains:

- `index.html` — static HTML entry (no `/api/auth/status` preload)
- `assets/*` — content-hashed JS, CSS and font bundles
- `brand-icons/*` — bundled brand SVGs served from the same origin

Because Playground routes internally in memory, **no SPA fallback rewrite rules are required** when
visitors load the configured root or subpath URL.

## 2. Hosting requirements

Deploy the static directory to **any static host or CDN** that satisfies these isolation and header
requirements:

- **Dedicated origin or subdomain:** Serve Playground from its own origin (never on the same origin
  as a real Homora instance) so browser storage, service workers, and cookies remain isolated.
- **No runtime secrets or write endpoints:** The host serves static `GET`/`HEAD` files only.
- **Caching headers:**
  - `index.html`: `Cache-Control: no-cache` (so updates and rollbacks take effect immediately)
  - `assets/*`: `Cache-Control: public, max-age=31536000, immutable`
  - `brand-icons/*`: `Cache-Control: public, max-age=86400`
- **Security headers:**
  - `Content-Security-Policy`:
    `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'`
    (you can replace `'unsafe-inline'` in `script-src` with the SHA-256 hash of the small
    theme-init `<script>` block in `index.html`)
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: no-referrer`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`

Verify the artifact locally before uploading:

```bash
pnpm playground:preview
# or for a subpath build:
pnpm playground:preview --base /homora-demo/

# Automated isolation and static browser E2E checks:
node --test scripts/test/playground-isolation.test.mjs
pnpm test:playground:e2e
```

### Deploying on Vercel

`apps/playground/vercel.json` preconfigures the build command, output directory, cache headers, and
strict CSP (`connect-src 'none'`). To publish the standalone app on Vercel:

1. Create a new Vercel project connected to this repository on a dedicated domain or subdomain
   (never the same origin as a real Homora instance).
2. Set **Root Directory** to `apps/playground`.
3. Keep Node.js pinned to `24.x` (matching `.nvmrc`). Vercel reads `apps/playground/vercel.json`
   automatically (`buildCommand: "cd ../.. && pnpm playground:build"`, `outputDirectory: "dist"`,
   and the security/cache headers).
4. Optional: set `PLAYGROUND_BASE` as an environment variable only if serving under a non-root
   subpath.
5. Deploy and run the post-publication smoke checklist below before linking the URL anywhere.

## 3. Post-publication smoke checklist

Before sharing or linking a published Playground URL, verify in a clean browser profile:

1. Opening the published URL loads **Home Starter** immediately without login or blocking modals.
2. Refreshing the page (including under a subpath, if configured) succeeds with HTTP 200 and zero
   404s.
3. Browser DevTools **Network** tab shows **zero** requests to `/api/*`, third-party origins,
   favicons, or release feeds during navigation, service creation, scenario switching, and
   monitoring simulation.
4. Bundled brand icons render cleanly on service cards and pinned items.
5. Switching across all six scenarios, opening the Host Map, reviewing an agent proposal, and
   triggering a simulated failure and recovery all succeed with zero console or page errors.
6. **Reset → Clear all Playground data** restores **Home Starter** cleanly, and **Copy link** copies
   only the canonical homepage URL.
7. Both languages (**EN** and **PT**), both themes (light and dark), keyboard navigation (`Escape`
   closes dialogs and restores focus), and a `360px` mobile viewport render cleanly with zero
   horizontal overflow.
8. Security headers and `Content-Security-Policy` (`connect-src 'none'`) are present on the
   `index.html` response.

## 4. Rollback procedure

Keep each published static build as an immutable release snapshot on your static host:

1. Point the static host or CDN alias back to the previous verified snapshot.
2. Invalidate `index.html` at the CDN edge (hashed `assets/*` paths remain immutable and safe).
3. Re-run the smoke checklist against the restored build.

## 5. Where to add the live URL after verification

Do **not** add a live Playground link before a deployment is published and passes the smoke
checklist above. Once verified, add the canonical URL to:

- `README.md` (English) and `README.pt-BR.md` (Portuguese)
- `docs/index.md` (English) and `docs/pt-BR/index.md` (Portuguese)
- `docs/user-guide/playground.md` (English) and `docs/pt-BR/user-guide/playground.md` (Portuguese)
