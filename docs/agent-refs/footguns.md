# Footguns

Mistakes that already cost time here. Add one when a failure was surprising and can happen again.

## Build and types

- **Sources in development, `dist` in production.** Type checks, Vitest, `pnpm dev` and script
  tests read workspace packages from `src` through the `@homora/source` export condition, so no
  pre-build is needed. `pnpm build` and the Docker images use `tsconfig.build.json`, which drops
  that condition and compiles `dist`. A new package export needs both a `@homora/source` entry and
  its `dist` entries.
- **Node refuses TypeScript syntax in a package.** Script tests run sources with Node's type
  stripping, so `erasableSyntaxOnly` is on: no parameter properties, enums or namespaces.

## Formatting and lint

- **Format with oxfmt only** (`pnpm exec oxfmt <files>`, from the repository root). Prettier does
  not find this configuration and rewrites quotes and line widths across files.
- **A commit that moves files can change their code.** The pre-commit hook runs `oxlint --fix` on
  every staged file, so old code that only moved is rewritten too, and has broken types and
  weakened assertions. After such a commit, review the non-import changes and run `pnpm type-check`.
- **The pre-commit `oxlint --fix` turns `return undefined` into `return;`,** and a bare return at
  the end of a function then counts against `no-useless-return`. A test double that answers
  nothing returns `null`.
- **`unicorn/prefer-query-selector` is off.** Its `--fix` rewrites `getElementById` to
  `querySelector` and drops the element type. Do not turn that rule back on while pre-commit
  runs `oxlint --fix`.
- **Splitting a component can break lint.** A constant or function exported from a `.tsx` file
  fails `only-export-components`, an inline render prop that returns JSX fails
  `no-unstable-nested-components`, and an eleventh runtime import fails `import/max-dependencies`.
  Move the values to a `.ts` module, build the element before the prop, and group the pieces by
  responsibility.

## Frontend

- **Several URL parameters changed in one click overwrite each other** when each starts from the
  router's location, which only catches up on the next render. Change them through
  `useSearchParam` (`src/hooks/use-search-param.ts`), which starts from the last address asked for.
- **The test worker is shared** (`isolate: false`): module state and the React Query cache outlive
  a test file. Reset caches in `vitest.setup.ts` and run a shuffled order
  (`pnpm exec vitest run --sequence.shuffle.files --sequence.seed=<n>`) after touching shared state.
- **A `Suspense` fallback stays for at least 300 ms.** React holds it even when the lazy code is
  already downloaded. A page that must show at once uses `splitPage`.
- **Chunk grouping can break module order.** `codeSplitting.groups` without
  `strictExecutionOrder` built a blank app (`t is not a function`) while types and unit tests
  passed. Open the built image after changing how the web is split.

## Backend

- **A Zod schema built inside a loop costs more than the parse.** `.optional()`, `.array()` and
  `z.object()` build a new schema on every call; a row check that runs per bucket or per service
  defines its schema once at module level. The uptime budget test caught it.

## End-to-end tests

- **Two end-to-end runs on one machine break each other.** They share the `homora-e2e:local` image
  and the container label, and each run's global setup removes every labeled container, so a run
  from another worktree kills your containers mid-test (`ERR_CONNECTION_REFUSED`, then "No such
  container") and can replace your image. Run one at a time, and rebuild the image before running.

## Generated files

- Integration catalogs come from `pnpm integration:catalog`; never edit them by hand.
- The shadcn CLI may write `cn` imports as `"cn"`; use `@homora/ui/lib/utils`.
- `turbo` rewrites its managed block in `AGENTS.md`. Commit it as it is.

## Agent hooks

- The impeccable engine binary is not committed: the launcher downloads and verifies it on first use.
  A hook's short timeout can interrupt that download, so run it once by hand:
  `sh <skill directory>/scripts/impeccable engine-probe`, for example in
  `.github/skills/impeccable`.

## Shell

- `pkill -f <pattern>` can match the shell that runs it. Stop a dev server by the process id listed
  for its port.

## Documentation site

- A link from `docs/` to a file outside it breaks `pnpm docs:build`, unless the link is mapped in
  `repositoryLinks` in `docs/.vitepress/config.mts`.
