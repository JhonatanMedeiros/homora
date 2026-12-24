# Footguns

Mistakes that already cost time here. Add one when a failure was surprising and can happen again.

## Build and types

- **Sources in development, `dist` in production.** Type checks, `bun test`, `bun run dev` and script
  tests read workspace packages from `src` through the `@homora/source` export condition, so no
  pre-build is needed. `bun run build` and the Docker images use `tsconfig.build.json`, which drops
  that condition and compiles `dist`. A new package export needs both a `@homora/source` entry and
  its `dist` entries.
- **A Vite config needs the condition too.** `resolve.conditions` covers only what Vite bundles; with
  `--configLoader native` Bun resolves the config's own imports. The `dev` scripts therefore start Vite
  with `bun --conditions=@homora/source`; `bun run vite` does not pass the flag on.

## Formatting and lint

- **Format with Bun** (`bun fmt <files>`, from the repository root). The formatter reads `.oxfmtrc.json` in the repository root.
- **A commit that moves files can change their code.** The pre-commit hook runs `oxlint --fix` on
  every staged file, so old code that only moved is rewritten too, and has broken types and
  weakened assertions. After such a commit, review the non-import changes and run `bun run type-check`.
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
- **DOM teardown must finish before the next file.** `test.setup.ts` gives deferred focus callbacks a timer turn after
  unmounting React so they still have a document.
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

- **An end-to-end run tests an image, not your working tree.** `bun run test:e2e:build` tags the image
  per checkout, so worktrees no longer replace each other's image or remove each other's containers,
  but a run against a stale image of your own still tests old code: rebuild after changing the
  application. A `HOMORA_E2E_IMAGE` shared by two worktrees brings the collision back.

## Generated files

- Integration catalogs come from `bun run integration:catalog`; never edit them by hand.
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

- A link from `docs/` to a file outside it breaks `bun run docs:build`, unless the link is mapped in
  `repositoryLinks` in `docs/.vitepress/config.mts`.
