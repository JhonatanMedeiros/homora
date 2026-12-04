# ADR 0048: Typed HTTP contracts and declared route access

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
  on `zod`, `@homora/shared`, `@homora/device-contract` and `@homora/utils`; it carries no server or
  client framework.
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
- **The `/api/v1` OpenAPI document is generated** from the REST contracts with Zod's
  `z.toJSONSchema()`. The committed `apps/backend/openapi/v1.json` is verified by a test and
  refreshed with `pnpm openapi:write`.

## Alternatives

- **tRPC, ts-rest or a generated client.** They tie the wire format or the type system to a
  third-party release cycle, and the API must stay plain HTTP for the phone, the watch, the remote
  agent and REST agents.
- **Fastify's JSON Schema validation with a type provider.** It would keep a second schema
  language next to Zod, which the MCP tools and stored-data parsing already use.

## Consequences

A contract change is one edit that fails to compile on the side that did not follow. Response
schemas must use plain or loose objects, never strict ones, so that clients stay forward compatible.
Wire paths, statuses and error codes are unchanged: routes that answered 404 for an invalid id
declare it with `invalidParams`, and the REST API keeps its code-only error bodies.
