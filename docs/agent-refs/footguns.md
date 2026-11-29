# Footguns

Mistakes that already cost time here. Add one when a failure was surprising and can happen again.

## Build and types

- **Types missing after adding a message key or package export.** Apps resolve sibling packages
  from `dist`. Rebuild the package (`pnpm --filter @homora/i18n build`) or run `pnpm type-check`.
- **Tests fail to resolve `@homora/*` in a fresh checkout.** Compile first with `pnpm type-check`.

## Formatting and lint

- **Format with oxfmt only** (`pnpm exec oxfmt <files>`, from the repository root). Prettier does
  not find this configuration and rewrites quotes and line widths across files.
- **The pre-commit `oxlint --fix` can break types:** it rewrites `getElementById('id')` to
  `querySelector('#id')`, which loses the element type. Write
  `querySelector<HTMLElement>('#id')`.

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
