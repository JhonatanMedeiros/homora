---
name: homora-e2e
description: Add, change, run or debug the Homora end-to-end tests under e2e/ (Playwright against the homora Docker image). Use for new browser flows, a failing or flaky e2e test, or the e2e job in CI.
---

# Homora end-to-end tests

Read [maintaining the end-to-end tests](../../../docs/maintainers/e2e.md) first: it is the source of
truth for how the suite works, what it covers and what it leaves out. Then read
[the test rules](../../../e2e/AGENTS.md) and [the standards](../../../docs/standards.md#testing-and-documentation).

## Decide whether it belongs here

An end-to-end test is for what a unit test cannot see: the frontend and API together, nginx, the
container start-up, the volume, upgrades. If a unit or route test can check the rule, write that
instead. Keep the suite small; each test costs a container and seconds on every pull request.

## Steps

1. Write the user's goal and the visible result before any code.
2. Add `e2e/tests/<flow>.spec.ts`. Take the `homora` fixture (a fresh container, so no cleanup) and
   reuse `e2e/support/actions.ts`; extend it only when two tests need the same action. Opt into
   `monitoringTarget` only for tests that need the stoppable HTTP target.
3. Find elements by role and accessible name, as the English interface shows them. Do not add test
   identifiers to the product.
4. Wait for something observable. Never `networkidle` (the interface keeps requests open), never a
   sleep, never a retry or a wider timeout to get green. A wait that is genuinely slow gets its own
   explicit timeout and a comment with the measured cause.
5. A second instance (`extraInstance`) is for flows between installations, such as export and import.
6. Accounts, addresses and files are synthetic. Never point a test at real infrastructure or add a
   real credential, even in a trace or log.

## Run

```sh
bun run --bun playwright install chromium --only-shell   # once
bun run test:e2e:build                                  # after any application change
bun run test:e2e
bun run --bun playwright test -c e2e/playwright.config.ts <file> --repeat-each=5
```

The tests exercise the image, not the working tree: rebuild before judging a result. Repeat a new
test at least five times, and with two workers, before trusting it.

## Debug a failure

- Read the trace from the command line with the `playwright-trace` skill (actions, failed requests,
  console errors and the DOM at the failing step). A person can open it with
  `bun run --bun playwright show-trace e2e/test-results/<test>/trace.zip`. The container log is attached
  as `homora.log`.
- In CI, download the `e2e-report-<shard>` artifact from the failed `e2e (N/2)` job.
- A container that does not become ready: `docker logs` of the `homora-e2e-*` container. nginx answers
  before the API, so a 502 only means the API has not started yet.
- Leftovers from an interrupted run carry the label `homora.e2e=true`; the next run removes them
  once their runner has exited (the `homora.e2e.run` label holds its process id).
- Find the cause: a race in the test, state shared between tests, or a real bug. If a timing budget in
  CI has to change, say what was measured.

## Before delivering

`bun run check` and `bun run test:e2e` (repeat a new test), plus `bun run docs:build` if `docs/` changed. Report
what ran, what did not and what the suite still does not cover. Open the PR with the `homora-pr` skill.
