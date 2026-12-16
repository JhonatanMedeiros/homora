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
- Routes live in `src/app-routes.tsx`; old URLs keep redirecting. `pages/` compose routes,
  `features/<domain>/` own one of eight domains that import only the lower ones (`webDomains` in
  `oxlint.config.ts`), and `components/`, `hooks/`, `lib/` hold what several domains share. Shared
  folders never import features or pages, and features never import pages.
- Group related feature files into subfolders with an `index.ts` before a folder reaches 40 direct
  files, counting tests and translations. Outside a subfolder, including siblings, import its
  entry point. See [ADR 0061](../../docs/decisions/0061-module-subfolders.md) for the guard and
  narrow locale and code-splitting exceptions.
- Call the API with `api.request(contract, …)` from `src/lib/api-client.ts`; shared server state
  goes through `useApiQuery` and `invalidate` in `src/lib/server-state.ts`
  ([ADR 0051](../../docs/decisions/0051-frontend-server-state-and-routing.md)). Never call `fetch`
  directly or write `response.json() as Type`. Test doubles answer what the contract declares.
- A screen's text goes in its domain's `messages/` folder, in a pair of files per topic
  (`<topic>.en.ts` and `<topic>.pt-br.ts`) changed together; shared words and API errors stay in
  `@homora/i18n`. Only the language on screen is downloaded, so never import both catalogs from
  application code.
