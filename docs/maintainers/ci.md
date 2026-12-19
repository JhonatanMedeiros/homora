# Maintaining continuous integration

Pull requests to `main` (and the merge queue, if one is enabled) run the workflow in `.github/workflows/ci.yml`. This page explains how it is organized, what each time budget means and how its caches work.

## Jobs

| Job        | Runs                                                                                                                                                                                                                | Budget per step               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `static`   | `bun run lint`, `bun run format:check`, `bun run type-check` and `bun run test:scripts`, in one job so that the setup is paid once                                                                                  | 40 s, 10 s, 20 s, 30 s        |
| `test`     | Three parallel shards of `scripts/ci/run-tests.mjs N/3`; Bun loads workspace packages from source through the `@homora/source` condition                                                                            | 120 s, 30 s                   |
| `build`    | `bun run build` and `bun run docs:build`                                                                                                                                                                            | 60 s, 40 s                    |
| `docker`   | Builds the `homora` and `discovery-agent` image targets, in parallel; on pull requests the `homora` job saves its image as the `homora-e2e-image` artifact                                                          | job limit: 10 min             |
| `e2e`      | Pull requests only: two shards of the [end-to-end tests](e2e.md) (`--shard=N/2`), each on its own runner against the image the `docker (homora)` job built                                                          | 120 s each; job limit: 10 min |
| `changes`  | Finds whether the pull request touches `clients/`, `packages/design-tokens/`, root package manifest, Bun lockfile and configuration, `.nvmrc`, `ci.yml` or `clients.yml`, and whether it changes only documentation | job limit: 2 min              |
| `apps`     | Only when it does: `clients.yml` tests and builds the phone app and the watch app, in parallel                                                                                                                      | job limits below              |
| `validate` | Passes only when every job above passes; `apps` may be skipped only when `changes` found nothing for it, and `test`, `docker` and `e2e` only for a documentation-only pull request                                  | -                             |

The `main` ruleset requires a pull request and **only `validate`**. It aggregates everything else, so adding, splitting or renaming a job does not change the rule. `bun run check` still runs lint, formatting and types in parallel, then the tests, locally and in the release workflow.

The shared setup installs Bun from `.bun-version`, restores the Turborepo cache and installs dependencies from `bun.lock`. The release workflow chooses the tooling of the checked-out tag so older releases can still be rebuilt.

## Documentation-only pull requests

A pull request whose every changed file is under `docs/` or is a Markdown file at the root (`README.md`,
`CHANGELOG.md`, `AGENTS.md`…) skips `test`, `docker` and `e2e`. None of them can be affected: `.dockerignore` leaves
`docs/` and the agent files out of the image, nothing in the image is built from the root Markdown files, and a
documentation-only change selects no test. `static` still checks formatting and the agent instructions, and `build`
still builds the documentation site, which catches broken pages. A Markdown file anywhere else, such as a package
`README.md` or a skill, runs everything. The merge queue and pushes to `main` ignore the rule. The filter is the
`grep -qvE` pattern of the `changes` job; `scripts/test/docs-change-filter.test.mjs` keeps it and the `validate` rule
from regressing.

## Android apps

The phone job installs the Bun workspace from `bun.lock`; the watch remains a separate Gradle project. The `apps` jobs run Gradle, which has no step budget: the phone job is limited to 30 minutes and the watch job to 20, and
their Gradle downloads are cached by `actions/setup-java`. They sign with a throwaway key. The release builds them again
with the same workflow and then signs them; see [releases](releases.md#phone-and-watch-apps).

## Time budgets

Every command of the Bun workspace in the workflow runs through `scripts/ci/budget.mjs`, which fails the step when it exceeds its budget (and kills it at three times the budget if it hangs). The budgets are regression guards, set above what the hosted runners measure today so that only a real slowdown turns the build red. Do not raise a budget to make a build pass: find out what got slower. The job limits (`timeout-minutes`) bound the whole job, setup included.

Locally, the pre-push hook (`.husky/pre-push`, `scripts/pre-push.mjs`) runs formatting, lint and types on what the push changes. It reports its time and aims at 9 seconds; it does not fail on time. Do not skip it with `git push --no-verify`: CI runs the same checks, so fix what it reports. While working, `bun run check:changed` runs these checks plus the tests your diff can reach, and prints only failures.

## Local check for a branch

`bun run check:changed` (`scripts/check-changed.mjs`) runs formatting, lint and types on what the branch changes since it left `origin/main` (pass `--base <ref>` for another base), then every script test and the tests selected by `scripts/ci/select-tests.mjs`. It prints only failures. It does not build the applications or the documentation site.

The script tests also guard conventions: `agent-docs.test.mjs` checks the agent instructions (links, `AGENTS.md` and `CLAUDE.md` pairs, length) and `design-tokens.test.mjs` rejects palette colors and `space-*` utilities in product code.

## Which tests run

- **Pushes to `main` (and the merge queue, if enabled): the whole suite.** The workflow has a `merge_group` trigger so a merge queue would test the exact commit that will land. GitHub does not offer the merge queue for repositories owned by a personal account, so today the ruleset only requires `validate` on the pull request, and a pull request is tested against the `main` it was last updated with. Move the repository to an organization and add the queue rule to use it.
- **Pull requests:** `scripts/ci/select-tests.mjs` runs all tests when a shared configuration, manifest,
  lockfile, test preload, migration or CI file changes. For source changes it selects tests in the
  changed workspace and all its transitive dependents. Documentation-only changes select no unit tests.
- Each shard runs Bun workers up to the available CPU count, capped at eight. Files are isolated and
  run their cases in declaration order. The script tests retain the previous runner’s absence of a
  per-test deadline. The CI step still has its 30-second budget.

## Lint, formatting and types

- **Lint:** `bun run lint` uses Bun’s type-aware linter with `oxlint.config.ts` and the repository’s custom
  `homora/shared-controls` plugin. Warnings and unused disable directives fail CI. The configuration
  also enforces package boundaries, import cycles, the ten-runtime-import limit and React Fast Refresh.
- **Architecture guards.** Besides the lint boundaries, which include the one-way order of the eight web domains (`webDomains`), tests hold the rules that lint cannot express. `apps/backend/src/contracts-registered.test.ts` fails when a route contract of `@homora/contracts` has no registered route; `packages/contracts/src/contracts-coverage.test.ts` fails when a route answers or accepts an undeclared shape outside its list of exceptions; `apps/backend/src/modules/agents/rest/openapi.test.ts` and `apps/backend/src/core/http/web-openapi.test.ts` compare the generated descriptions with `apps/backend/openapi/v1.json` and `web.json` (`bun run openapi:write` updates both); `scripts/test/sql-cast-ratchet.test.mjs` fails on any type asserted on a prepared SQLite read; `scripts/test/sql-prepare-ratchet.test.mjs` fails when a backend file outside `modules/monitoring/` gains prepared SQL beyond `scripts/ci/sql-prepare-baseline.json`, and asks for `node scripts/ci/sql-prepare-ratchet.mjs --write` when the count falls; `scripts/test/web-api-calls.test.mjs` fails when the web app calls `fetch` outside the contract client and its short list of exceptions; and `apps/frontend/src/i18n/i18n.test.tsx` requires the same keys in both languages of every domain catalog.
- **Format:** `bun fmt` reads `.oxfmtrc.json`. The integration catalog generator pipes its output through
  the same formatter before checking or writing the generated files.
- **Types:** `bun run type-check` runs Bun’s checker against workspace and end-to-end projects in
  parallel. The build uses the TypeScript compiler to emit JavaScript and declarations from workspace
  packages. Scripts inspecting TypeScript syntax use `oxc-parser`.

## Turborepo cache

Turborepo skips tasks whose inputs did not change. A GitHub runner is discarded after each run, so the cache has to be stored somewhere:

- **Remote Cache (recommended).** When `TURBO_TOKEN` and `TURBO_TEAM` are set, Turborepo shares results across branches, CI runs and your machine.
- **GitHub cache (fallback).** Without a token or team (for example in pull requests from forks, which cannot read secrets), the setup action keeps `.turbo/cache` between runs of the same branch.

### Configure the Remote Cache

1. Create a token in the Vercel dashboard under **Account Settings → Tokens**. Give it the shortest expiry you are comfortable renewing. A token created on a personal account can access everything in that account, not only the cache, so treat it as a sensitive secret.
2. In the GitHub repository, open **Settings → Secrets and variables → Actions** and add:
   - the **secret** `TURBO_TOKEN` with the token;
   - the **variable** `TURBO_TEAM` with the team slug (for a personal account, the account slug). The workflow also accepts it as a secret.
3. Open a pull request and check that the Turborepo output says `Remote caching enabled` and that a second run shows `cache hit` lines.

To authenticate artifacts, you can also set a `TURBO_REMOTE_CACHE_SIGNATURE_KEY` secret and `remoteCache.signature: true` in `turbo.json`; Turborepo then rejects cache entries that were not signed with the key.

## Docker layer cache

The `docker` jobs read and write a GitHub Actions cache per image target. On pull requests the `homora` job saves the image it built as an artifact, and the two `e2e` jobs load it and each run half of `bun run test:e2e`, so the image is built once and the suite's time is split as it grows (add a shard rather than raising the budget). Each `e2e` job installs only Chromium, downloaded on every run because restoring a cache takes as long and the system libraries cannot be cached. It runs three tests at a time on the runner's four cores (`HOMORA_E2E_WORKERS`), since most of a test is waiting for its own container. Do not raise its budget to hide a slowdown. Pushes to `main` run only the `docker` jobs, to refresh the cache that pull requests can read: a cache is visible to its own branch and to the default branch, not to other branches. `.dockerignore` excludes documentation, workflows and agent files so that editing them does not invalidate the build layers.
