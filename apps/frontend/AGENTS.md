# Frontend

Presents and collects data. It never reaches SQLite, local files, integration credentials or
infrastructure APIs directly.

- Read [Interface (Frontend)](../../docs/standards.md#interface-frontend) before changing UI, and
  [DESIGN.md](../../DESIGN.md) before changing how it looks. Review with
  [UI review](../../docs/agent-refs/ui-review.md).
- Compose shadcn primitives from `@homora/ui/*`; use the `shadcn` skill. Raw controls are
  exceptions that the standards describe.
- Style with semantic tokens from `src/style.css`: no palette colors and no `space-*` utilities
  (`scripts/test/design-tokens.test.mjs` fails on them).
- First load uses a skeleton from `src/components/skeletons.tsx`; actions use a disabled button
  with a spinner; polling keeps the content on screen.
- `pages/` compose routes, `features/<name>/` own one capability, `components/`, `hooks/` and
  `lib/` hold only what several capabilities share. Shared folders never import features or pages,
  and features never import pages.
- Read JSON answers with `readJson` from `src/lib/response.ts`, never `response.json() as Type`.
