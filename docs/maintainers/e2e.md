# Maintaining the end-to-end tests

The end-to-end tests in `e2e/` drive a real browser against the `homora` Docker image, the one users
install. They cover what the unit tests cannot: the frontend and the API talking to each other, nginx,
the container's start-up and its volume. They are not a second copy of the unit tests; a rule that a
unit test can check belongs there.

## Running them

Docker and Bun (the version in `.bun-version`) are required.

```sh
bun run --bun playwright install chromium --only-shell   # once
bun run test:e2e:build                                  # builds this checkout's image
bun run test:e2e
```

Rebuild the image after changing application code: the tests exercise the image, not the working
tree. Each checkout (the main one and every worktree) builds and tests its own image, tagged
`homora-e2e:<folder>-<hash of its path>`, so worktrees can run the suite at the same time. To test
another image, set `HOMORA_E2E_IMAGE` for both commands. `HOMORA_E2E_WORKERS` changes the number of
parallel workers (default 2; CI uses 3).

These commands are not part of `bun run check` or `bun run test`, which stay free of Docker. CI runs them on
pull requests, split across the `e2e (1/2)` and `e2e (2/2)` jobs, against the image the
`docker (homora)` job has just built.

With a coding agent, invoke the [`homora-e2e` skill](https://github.com/JhonatanMedeiros/homora/blob/main/.agents/skills/homora-e2e/SKILL.md); this guide remains the source of truth.

The `playwright-trace` skill, from Playwright itself, lets an agent read a failure's trace from the
command line. Like every skill in `.agents/skills`, it reaches Codex and Antigravity there and Claude
Code and Hermes through the links in `.claude/skills` and `.hermes/skills`. It comes from the installed
package, so `scripts/test/playwright-skills.test.mjs` fails when an update changes it: regenerate it
with `bun run --bun playwright init-skills --loop agents` in an empty folder and copy
`playwright-trace` over the repository's copy. The other skills that command installs are left out:
`playwright-cli` needs a separate global package, and components are tested with `bun test`.

## How it works

- Every test starts its own container with an empty volume and a free port on one private Docker
  network created for the run. Tests that opt into `monitoringTarget` also get a small HTTP target
  they can stop. Adding or removing bridges — or letting Linux auto-assign link-local IPv6
  addresses to each container's host `veth` interface — triggers `net::ERR_NETWORK_CHANGED` in
  Chromium on Linux, so CI disables IPv6 on new interfaces (`net.ipv6.conf.default.disable_ipv6=1`)
  before running the suite. Tests share no application state, so they run in parallel and in any
  order.
- Before any test, the global setup starts one instance, waits until it is ready and removes it. The
  first container of a freshly loaded image reads it from disk: in CI, where each shard has just run
  `docker load`, that took 15.6 s of a first test's 30 s. The setup pays it once, outside every test.
  Measured on a developer machine, the whole setup takes about 1.6 s with the image out of the page
  cache and 0.9 s with it cached.
- Published ports come from a slice per parallel worker, below the ephemeral range
  (`support/ports.ts`), so two workers are never handed the same one before Docker binds it.
- Everything the tests create carries the label `homora.e2e=true` and the run's id in
  `homora.e2e.run` (the process id of the Playwright runner); the run's network is
  `homora-e2e-<id>`. A run removes what it created when it ends, and at start what runs that are no
  longer alive left behind, never the containers of a run still in progress.
- Retries are off. A failure keeps a trace, a screenshot and the container log; in CI each shard
  uploads them as the `e2e-report-<shard>` artifact.
- The accounts and addresses are synthetic and live only inside the throwaway containers.

## Writing a test

- Start from a user's goal and check its visible result. Find elements by role and accessible name, as
  the interface presents them; do not add test identifiers to the product for this.
- Wait for something observable. Never wait for `networkidle`, because the interface keeps requests
  open, and never sleep.
- Homora answers only its own origin, so the instance sets `HOMORA_ALLOWED_ORIGINS` to the published
  port. A test that opens another origin fails by design.
- Docker networks are private ranges, so a service that monitors a container must allow private
  networks (`allowPrivate` in `addService`).
- The shortest check interval is 30 seconds and the monitor looks for due checks every 10, so a status
  change takes about 35 seconds. The page refreshes statuses once a minute; `expectStatusCount` reloads
  to ask sooner. Keep such tests few.
- Do not widen a timeout or add a retry to pass. Find the cause.

## What is covered, and what is not

Covered: first access and sign-in, persistence across reloads and a restart, export and import into an
empty instance, a service going online and then offline, a public service held while its connectivity
reference is down, a documented failure being recalled and its
runbook resumed when it happens again (with nothing of it on the public status page), the security
headers on every kind of response, and TV Mode: a saved profile that paginates and rotates, a manual
incident and its recovery, a lost connection, privacy exclusions and an expired session. That test
drives the display's clock, so it waits for no real 30-second refresh. Personalization is covered too:
editing, discarding, saving and resetting the look, a theme, a page look, a rotating wallpaper (with the
browser clock), safe mode, a shared uploaded icon, and a large group in the table and status grid.

The inventory has one long journey: a NAS placed in a rack with its disks, address, monitors,
electricity rate and diagram, its label decoded and opened while signed out, a disk replaced, and the
same relationships read in a second instance restored from a database backup.

Not covered yet: other browsers, Brazilian Portuguese, narrow screens and themes, OIDC, passkeys,
Proxmox and Docker integrations, and the Android apps. Add them when a regression shows the need, not
all at once.

## UI check

`bun run ui:check` is not a test: it renders screens of a running development server in both languages,
both themes, a 360 px phone and a wide screen, saves screenshots and lists what it can measure
(horizontal scrolling, touch targets under 44 px, controls without a name, page errors). It runs on
demand, through the `homora-ui-check` skill, because the screens and their findings change with
every redesign. Its code is in `e2e/ui-check/`; `e2e/tests/ui-check-findings.spec.ts` tests the
measurements on fixed markup and runs with the suite.
