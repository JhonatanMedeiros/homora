# ADR 0052: Typed HTTP contracts and declared route access

**Status:** Accepted

## Context

An HTTP endpoint was described three times: a hand-written type in `@homora/shared`, a Zod schema
in a backend `http-schemas.ts` file, and a partial shape check in the web (`objectOf<T>()` followed
by `as T`). Renaming or removing a response field compiled on both sides. The REST OpenAPI document
was edited by hand and could drift from the routes. Authentication was decided from URL prefixes
(`path.startsWith(...)`), so a new route outside a known prefix was protected only by convention.

## Decision

- **`@homora/contracts`** holds every HTTP route as a `defineRoute` contract: method, path, access
  policy, and Zod v4 schemas for path parameters, query, body and success response. It depends only
  on `zod` and the domain packages whose vocabularies its schemas name (`@homora/shared`,
  `@homora/device-contract`, `@homora/utils`, `@homora/widgets`, `@homora/integrations` and
  `@homora/i18n`); it carries no server or client framework.
- **The backend registers routes from contracts** (`registerRoute` in `core/http`). Parameters,
  query and body are parsed before the handler runs and answer the route's documented error code.
  The handler's result is parsed through the response schema, so a field the contract does not
  declare, such as a column or a secret, never leaves the server. A result that does not match is
  logged by path and issue code and answers `internal-error`.
- **Every route declares its access policy**: `session`, `public`, `auth-flow`, `device`,
  `agent-rest`, `agent-mcp` or `machine-push`. The application refuses to start when a route has
  none, and authentication and CSRF checks read the declared policy instead of the URL.
- **The web calls routes through `createApiClient`**, typed by the same contracts. Responses are
  parsed with the server's schemas; objects drop fields they do not know, so a newer server never
  breaks a page that is still open. A failed status or an unexpected body is an `ApiError` carrying
  the server's error code.
- **Every answer and body is a full schema.** There is no pass-through helper: each schema is the
  single definition of its shape, tied to the shared type with `shaped<T>()`. A test
  (`packages/contracts/src/contracts-coverage.test.ts`) walks every route and allows an open answer
  or body only on a short list where something else owns the check: integration widget sources,
  whose shape a manifest declares at run time; page widget and appearance bodies, checked by the
  widget type and the appearance rules; and agent pushes, parsed only after the token is accepted.
- **The OpenAPI documents are generated** from the contracts with Zod's `z.toJSONSchema()`:
  `apps/backend/openapi/v1.json` for `/api/v1`, and `apps/backend/openapi/web.json` for every
  other route, which the web and phone apps use and which has no version of its own. Tests verify
  both, and `pnpm openapi:write` refreshes them.

## Alternatives

- **tRPC, ts-rest or a generated client.** They tie the wire format or the type system to a
  third-party release cycle, and the API must stay plain HTTP for the phone, the watch, the remote
  agent and REST agents.
- **Fastify's JSON Schema validation with a type provider.** It would keep a second schema
  language next to Zod, which the MCP tools and stored-data parsing already use.

## Consequences

A contract change is one edit that fails to compile on the side that did not follow. Response
schemas use plain objects, never strict ones, so that clients stay forward compatible: the server
strips what the contract does not declare, and a page still open after an upgrade drops fields it
does not know. A test double in the web tests must answer the full shape the contract declares.
Wire paths, statuses and error codes are unchanged: routes that answered 404 for an invalid id
declare it with `invalidParams`, and the REST API keeps its code-only error bodies.
