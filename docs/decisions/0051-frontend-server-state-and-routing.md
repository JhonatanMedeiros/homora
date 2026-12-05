# ADR 0051: Frontend server state, nested routes and feature domains

**Status:** Accepted

## Context

Each web hook managed its own `useState`, `useEffect`, abort controller, loading flag and refresh
callback, and the dashboard loaded the services once at the top of the shell to pass them down
through props. One catch-all route matched paths by hand into booleans that fed nested conditionals.
One product area was split across several feature folders, and interface text lived in large
catalogs far from the components that show it.

## Decision

- **Server state lives in `@tanstack/react-query`**, over the typed client of
  [ADR 0052](0052-typed-http-contracts-and-route-access.md). A query key is derived from the
  contract: `[path, params, query]`, so invalidating a contract refreshes every reading of it.
  Mutations invalidate what they change, and polling uses `refetchInterval`. Every other API call
  goes through the same client; only Better Auth endpoints, which are not Homora contracts, and the
  byte-limited release feed call `fetch`, and a script test holds that list. The loading rules of
  [the standards](../standards.md) stay: a skeleton while a query is pending for the first time,
  silent refresh while it refetches, a spinner on the button of a running mutation.
- **Routes are nested `react-router` routes** under an authenticated shell. The Home page and the
  filters of the card views (status, favorites, node, tag) live in URL search parameters, so a link
  or a reload opens the same view; a filter change replaces the history entry instead of adding
  one, and the page defaults to the one last chosen in the browser. The view and the arrangement
  stay stored preferences: they already survive a reload, and a link should not change them for
  the next visit. Legacy URLs keep redirecting.
- **Features are grouped into eight domains** with one-way dependencies enforced by oxlint. From
  the lowest: `topology`, `monitoring`, `catalog`, `integrations`, `agents`, `workspace`,
  `settings` and `shell`; each imports only the domains before it, so the Home composes everything
  and the card model knows nothing of the Home.
- **Feature text lives with its domain** in `features/<domain>/messages/`: one file per capability
  with both languages, gathered by `messages/en.ts` and `messages/pt-BR.ts` and merged into
  i18next at startup. The Portuguese catalog is typed by the English keys, and a test requires the
  same keys in both languages and no key owned by two catalogs. Shared text, API errors and backend
  notifications stay in `@homora/i18n`.

## Alternatives

- **SWR.** Similar, but React Query's mutation and invalidation model fits the review and settings
  flows better.
- **A framework router with loaders.** It would change the build and deployment model of the
  single-page app served by nginx.

## Consequences

Components read cached queries directly instead of receiving data through props. There is one
`QueryClient`, passed to each hook, so no provider has to wrap a component under test. The test
setup cancels and clears it after every test, because the shared Vitest worker does not isolate
modules, and delivers React Query notifications in microtasks, so tests on fake timers see them.
Test doubles must answer what the contract declares: an answer the schema rejects is a failed
request, as it would be in production.
