# ADR 0061: Cohesive module and feature subfolders

**Status:** Accepted; amends [ADR 0049](0049-backend-vertical-modules-and-registries.md).

## Context

Vertical modules keep each capability together, but a single flat directory still makes a large
module hard to navigate. Frontend features have the same problem. Grouping related files needs a
boundary that does not let the root or a sibling depend on a group's internal layout, and the
folder size needs a check that applies to future additions as well as the current tree.

## Decision

- Group related backend module and frontend feature files in cohesive subfolders. A subfolder has
  an `index.ts` for its exports. Files within it may import each other directly; code outside it,
  including sibling folders and the module or feature root, imports through that entry point.
  A backend subfolder does not import its own module's root index, avoiding cycles. Other code
  still imports backend modules only through their module root `index.ts`.
- Tests may import source files directly to mock or spy on them, as in
  [ADR 0041](0041-data-access-and-capability-folders.md). The entry-point rule is enforced for production
  imports by `oxlint.config.ts`, including relative and frontend alias imports.
- A directory under `apps/backend/src/modules/` or `apps/frontend/src/features/` may hold at most
  40 direct files. Tests, translations and fixtures count; subdirectories are counted separately.
  There is no baseline. `scripts/ci/folder-size.mjs` and its script test enforce the limit in
  both `pnpm check` and `pnpm check:changed`. Place new files in cohesive subfolders with entry
  points before an existing folder reaches the limit.

Import cycles are forbidden by `import/no-cycle` in `oxlint.config.ts`, which counts run-time
imports (type-only imports are ignored). The 35 files that already formed cycles on `main` are the
only exemptions; they are listed in `scripts/ci/import-cycle-baseline.json` and exempted file by
file in the same config. `scripts/ci/import-cycle-ratchet.mjs` runs the rule without the
exemptions, and `scripts/test/import-cycle-ratchet.test.mjs` fails when a file outside the baseline
starts a cycle or when a baseline file has left every cycle, so the baseline can shrink but not
grow. A new cycle is broken by moving the shared code to a leaf module that both sides import, or
by moving a registrar, route, or composition file that wires several folders to the module or
feature root, where folders can depend on it without a loop; a subfolder never imports its own
root index to break one.

## Narrow exceptions

- Translation `messages/` catalogs, including their language-specific children, need no index:
  English and Portuguese must remain separate downloads. Outside a feature, only the matching
  `src/i18n/domain-catalogs.en.ts` or `domain-catalogs.pt-br.ts` imports its language catalog;
  inside a feature its messages may import one another. The workspace's matching language
  catalogs may also import their toolbox messages directly.
- Fixture folders, such as `modules/weather/fixtures/`, contain test data rather than production
  modules and need no index.
- The import rule allows only the specific callers recorded in `oxlint.config.ts` to use these
  direct entries, keeping existing code splits and lightweight bootstrap paths:
  - `catalog/icons/icon-library-dialog` stays lazy for the icon picker.
  - `settings/studio/theme-studio`, `studio-store` and `studio-command` separate the lazy editor
    from its open state and command.
  - `shell/auth/auth-loading` and `use-auth` support authentication bootstrap without loading the
    sign-in page.
  - `workspace/home/services-screen` stays separate from the lazy home screen.
  - `workspace/toolbox/registry` and `tool-session` provide lightweight routing and session state
    without loading tool screens.

## Consequences

Internal folder layout can change behind an entry point, while the 40-file check keeps the tree
from growing flat again. Entry points take some maintenance, and the explicit lazy-loading and
locale exceptions must remain narrow so neither a single catalog nor an initial screen pulls in
unneeded code. Routes, MCP tools, stored data and public exports are unchanged by the moves.
