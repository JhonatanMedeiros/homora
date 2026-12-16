# Engineering Standards

This document establishes conventions to keep Homora simple, predictable, and
secure as it grows. It serves as an implementation guide, not a mandate to introduce
premature abstractions or unnecessary layers. Module boundaries and current constraints
are documented in [architecture](architecture.md).

## Module Boundaries

- `apps/frontend` presents and collects data; it never accesses SQLite, local files,
  integration credentials, or infrastructure APIs directly.
- `apps/backend` is the trusted boundary for authentication, authorization, validation,
  business logic, integrations, and persistence.
- `packages/utils` contains pure, domain-agnostic utilities (URL/host helpers, text,
  safe object traversal, time/durations, WCAG color math) with no `@homora/*`
  dependencies; `@homora/utils/node` isolates Node-only helpers such as PEM CA validation.
- `packages/shared` contains shared schemas, types, and domain-specific helpers. It never
  imports application-specific code, Node-only runtime modules, or secrets.
- `packages/db` defines the SQLite schema, migrations, and technical database access.
  Authorization logic and product workflows belong in application services, not
  in the database schema.
- Organize code by capability (services, connections, proposals, agents), avoiding
  premature generic abstractions. `createApp` should compose HTTP route modules;
  each route module should delegate reusable domain rules to testable functions.
- Prevent circular dependencies between capabilities. Expected control flow is
  UI → API/application service → persistence or external adapter.

## Interface (Frontend)

Import shared primitives by subpath, e.g. `@homora/ui/button`, and `cn` from `@homora/ui/lib/utils`. The frontend and UI package have separate `components.json` files; run the CLI from the frontend and review its destinations and dependencies. Shared web and phone colors and layout roles live in `packages/design-tokens/tokens.json`; regenerate its CSS and native JSON after changes. Web-only tokens remain in the frontend stylesheet. See `packages/design-tokens/README.md`.

- The UI is built with React, Tailwind CSS v4, and shadcn/ui (Radix primitives,
  `new-york` style, lucide icons). `apps/frontend/components.json` configures the CLI;
  the `shadcn` skill in `.agents/skills/shadcn` guides agents. Add primitives with
  `npx shadcn@latest add <component>` (inside `apps/frontend`) and review generated files:
  this project's CLI may generate `cn` imports as `"cn"`; correct them to `@homora/ui/lib/utils`.
- Primitives live in `packages/ui/src/components` (shadcn, aligned with tokens); the shell lives in `src/features/shell` (`app-shell.tsx`, with its navigation in `app-nav.ts`, `nav-rail.tsx` and `mobile-tabs.tsx`). Shared
  product components in `src/components`, route composers in `src/pages`, the route
  tree in `src/app-routes.tsx`, and product areas in the eight domains of `src/features`
  (`topology`, `monitoring`, `catalog`, `integrations`, `agents`, `workspace`, `settings`,
  `shell`, from the lowest). A domain imports only the domains below it, so a lower
  domain never learns how a higher one composes it. Colocate a hook, model, component and
  its tests in the domain that owns them; keep hooks and utilities used by the shell or
  several domains in `src/hooks` and `src/lib`. Shared folders must not import `features`
  or `pages`, and features must not import `pages`; oxlint enforces all three
  ([ADR 0051](decisions/0051-frontend-server-state-and-routing.md)). A screen's text lives in
  its domain's `messages/` folder, one file per language and capability; only shared
  words and API errors stay in `@homora/i18n`. Server state goes through `useApiQuery` and
  `invalidate`. Keep a source file under 300 lines: split a large screen into a state hook,
  a view model and named sections rather than raising the limit.
  Keep lightweight routing metadata separate from view entry modules so eager imports
  do not pull lazy pages into the shell. Avoid barrel files that combine both.
- Prefer an existing shadcn primitive for every interactive control and reusable
  visual pattern before writing custom markup. Use `Button`, `Input`, `Textarea`,
  `FormSelect` (composed from shadcn `Select`), `Checkbox`, `Switch`, `ToggleGroup`,
  `RadioGroup`, `Label`, `Card`, `Badge`, `Alert`, `Empty`, `Separator`, and the
  matching overlay primitives as appropriate. Product components should compose these
  primitives and add only product behavior or layout. Do not introduce raw `<button>`,
  `<input>`, `<select>`, or `<textarea>` in feature/page code when a project primitive
  fits. Exceptions include semantic links, structural HTML, file inputs that cannot be
  represented by the current primitive API, and cases where native behavior is a
  documented accessibility or platform requirement. Keep raw elements inside
  `packages/ui/src/components` implementations; do not edit those files as product call sites.
- Oxlint's `homora/shared-controls` rule checks JSX in the frontend and widgets, excluding
  test files and fixtures. For a documented native exception, use a line-scoped
  `oxlint-disable-next-line homora/shared-controls -- <reason>` with the platform or
  accessibility requirement. The shared primitives in `packages/ui` are outside the rule's scope.
- For sets of a few mutually exclusive choices, compose shadcn `ToggleGroup` or
  `RadioGroup`; do not build option cards from custom labels and hidden native inputs.
  Form labels and descriptions use `Field`/`FieldLabel`/`FieldDescription` and controls
  must have an accessible name (for composite controls, use `aria-label` or
  `aria-labelledby`).
- Styling must use semantic tokens (`bg-primary`, `text-muted-foreground`),
  defined in `src/style.css` and documented in `DESIGN.md`. Do not use hardcoded colors,
  `space-*` utilities, inline ad-hoc CSS per screen, or legacy generic utility classes.
  `className` is for layout, not for overriding component colors or typography.
  `scripts/test/design-tokens.test.mjs` fails on Tailwind palette colors and `space-*` utilities.
- Forms use `FieldGroup`/`Field`; alerts use `Alert`; empty states use `Empty`;
  service status always uses `StatusLight` (light, text, and color). Theming is driven by
  the `dark` class on `<html>` (`useTheme`).
- Loading and feedback follow one pattern:
  - **Initial load of a list, page or card region**: render a skeleton that mirrors the
    final layout, never a bare spinner or "Loading..." text. Reuse or add a composition in
    `src/components/skeletons.tsx` (built on the shadcn `Skeleton`) and wrap it in
    `LoadingRegion`, which announces the label once (`role="status"`, `aria-busy`) and
    hides the placeholder shapes from assistive technology. Pass the existing `*.loading`
    i18n text as the label. Skeletons honor `prefers-reduced-motion`.
  - **Submit or action in progress**: disable the button and show
    `<Spinner data-icon="inline-start" />` before its label. When several buttons share one
    `busy` flag, put the spinner only on the one that was pressed.
  - **Refreshing data already on screen** (polling): keep the current content; do not
    swap it back to a skeleton.
  - **Outcome**: use the shared `sonner` toaster for the result of explicit actions, with
    success, error or warning according to the result. Keep field validation, load failures
    and partial results inline when they need persistent context; avoid repeating transient
    success messages inline. Never put credentials or tokens in a toast. Do not skeleton a
    region whose absence is a valid state for users
    without Proxmox or integrations (for example the top bar telemetry), to avoid flicker.
  - Keep the skeleton shape close to the real component so the page does not shift when
    data arrives, and cover new compositions with a small test (see `skeletons.test.tsx`).
- Files in `packages/ui/src/components` mirror upstream shadcn; oxlint exempts them
  from Fast Refresh, pure-render checks, constructed context values and length checks that
  misfire on the `size` variant.

## Contracts and Validation

- Validate untrusted data at ingress: request bodies, URL params, query parameters,
  environment variables, serialized database fields, and external HTTP responses.
- The web calls the API with `api.request(contract, …)` from `apps/frontend/src/lib/api-client.ts`.
  The route contract in `@homora/contracts` types the request and parses the answer with the schema
  the server uses; objects keep fields they do not know, so a newer server never breaks a cached
  page. A script test fails on any other `fetch` (Better Auth calls and the byte-limited release
  feed are the listed exceptions) and on `response.json() as Type`; the widget host keeps one
  documented cast, because widgets own their source types.
- Prefer Zod schemas in `packages/shared` when the same contract is shared across
  frontend and backend. Backend-specific validation may remain in the backend.
  Use strict schemas at HTTP boundaries to reject unknown fields; keep normalization
  and domain rules in the functions that own them. Convert validation errors into safe,
  stable messages without leaking raw payloads or Zod internal stack details. Never use
  `as` type assertions as a substitute for runtime validation at external boundaries.
- Validate serialized data read from the database or encrypted vault before treating
  it as typed data. For credential payloads, do not log input contents or validation
  internals in route errors or server logs.
- HTTP endpoints and MCP tools must return explicit DTOs. Never return raw database
  rows that may contain secrets, password hashes, API tokens, internal references,
  or unapproved fields.
- Errors must present safe, user-friendly messages; internal details must never expose
  credentials, Authorization headers, tokens, or sensitive payloads. Distinguish between
  invalid input, unauthorized, conflict, and upstream failure.

## Persistence and Concurrency

- Every schema modification requires a versioned migration compatible with existing data,
  accompanied by tests verifying data preservation and default values. Use isolated
  temporary databases in tests; never delete user databases or backups.
- Group operations that comprise a single business decision within the same SQLite
  transaction (e.g., proposal creation alongside audit event logging). Handle conflicts
  and idempotent retries explicitly.
- In-memory caches must have documented scope, TTL expiration, invalidation triggers,
  and failure handling. In-memory state returns to initial defaults upon server restart.
- Secrets must never appear in API responses, logs, test snapshots, or test fixtures.
  Encrypted data and encryption keys share a documented, unified backup and recovery lifecycle.

## Integrations and Security

- Each adapter validates its own configuration and transforms external responses into
  strongly typed models. Failures, missing payload fields, or API version mismatches must
  not disrupt unrelated functionality.
- External calls must go through the shared destination and network transport policy:
  explicit private network authorization when required, validated DNS and pinned IP address,
  no following redirects, validated TLS, aggressive timeouts, and response body size limits.
- Agent tokens are scoped, revocable, rotatable, and stored as cryptographic hashes.
  Agent writes create reviewable proposals; human approval applies to the exact displayed diff.
- Treat names, descriptions, URLs, inventories, and external API responses as untrusted
  data. Never execute them as code, shell commands, or instructions.
- Do not introduce write capabilities to integrations, shell execution, unrestricted
  network discovery, or access to internal network endpoints without formal authorization
  policy and security review.

## Testing and Documentation

- See [test anti-patterns](agent-refs/test-antipatterns.md) for tests that are not worth keeping.
- Test observable behavior. Cover pure rules with unit tests, routes with temporary
  databases, and integrations with mocked network transports; test migrations independently.
  Do not depend on live networks or external infrastructure in standard test suites.
- When modifying authorization, contracts, persistence, integrations, or security,
  include negative and failure test cases alongside happy paths.
- Execute checks commensurate with the scope of changes (`pnpm check` and `pnpm build`
  for broad changes; targeted unit tests for isolated edits) and report exact test results.
  `pnpm test` imports the compiled workspace packages, so run `pnpm type-check` (which compiles
  them) or `pnpm build` first in a fresh checkout.
- The shared test setup gives Testing Library async queries 4 seconds and Vitest tests 15 seconds
  for CPU contention. In happy-dom, unexpected `fetch` calls fail the test; stub each intended
  request. Use fake clocks for deadline behavior and restore them after each test.
- Test files share one worker, module graph and DOM (`isolate: false` in `vitest.config.ts`) and run
  in random order in CI, so a test must leave nothing behind. `vitest.setup.ts` resets, after every
  file, mocks, stubs, fake timers, environment variables, module state, the DOM, storage, the
  locale and the viewport. What it cannot see is yours to clean up:
  - Change globals with `vi.stubGlobal` and `vi.stubEnv`, not by assignment. When a test must use
    `Object.defineProperty` on `window`, `navigator` or `document`, pass `configurable: true` and
    `writable: true`: the default makes the property read-only for every later file.
  - Stop what a test starts outside React: intervals, event listeners on `window` or `document`,
    servers and open database handles, in `afterEach`.
  - Do not read a value another test file computed; each file builds its own data and temporary
    databases.
  - A file that uses `vi.mock` runs in an isolated project automatically, so it needs no list entry.
  - To reproduce an order-dependent failure, use the seed printed by CI:
    `pnpm exec vitest run --sequence.shuffle.files --sequence.seed=<seed>`.
- End-to-end tests (`e2e/`) check the shipped Docker image in a real browser: use them for what
  unit tests cannot see, such as the frontend and API together, nginx and the container's start-up.
  See [maintaining the end-to-end tests](maintainers/e2e.md).
- Never make a test pass by retrying it, widening a timeout or skipping it. A check that needs a
  retry has a bug (a race, state that leaks, a hidden dependency); find it. When a wait is
  genuinely slow, make the cause faster or the wait explicit, and say what you measured.
- Keep documentation up to date: README for setup/usage; architecture for boundaries
  and designs; evolution plan for validated progress; this document when conventions evolve.
- For architectural decisions with lasting impact, create `docs/decisions/NNNN-title.md`
  documenting context, decision, alternatives, consequences, and status. ADRs are not
  required for local refactorings.

## Criteria for New Abstractions

Before introducing a new layer, interface, framework, or dependency, explain the
concrete duplication or risk it eliminates and who consumes it. Prefer two small,
explicit implementations over a complex, speculative abstraction. Extract services,
ports, or repositories only when doing so reduces tangible coupling, shares a rule,
or simplifies testing without obscuring execution flow.

## Local widget modules

Keep each local widget's definition, configuration logic, translations and UI in `packages/widgets/src/widgets/<type>`. Compiled entries must not import React or shared UI; source-only UI uses `@homora/ui` and the widget host context for locale and translations. Register the definition and UI, validate portable configuration through the definition and preserve existing storage and transfer formats. See [ADR 0026](decisions/0026-widget-modules.md). New source contracts or permissions need separate design and review.

## Local widget contributions

Use `pnpm widget:create <type>` and follow the [widget creation guide](create-widget.md). Keep definition, logic, translations, tests and UI in the module; do not add widget-specific host branches. Future widget issues must account for the scaffold, module structure, compatibility and validation.
