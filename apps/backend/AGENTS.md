# Backend

The trusted boundary: authentication, authorization, validation, business rules, integrations and
persistence. Module map: [architecture](../../docs/architecture.md#module-map).

- Validate everything that enters: bodies, params, query strings, environment, stored JSON, vault
  payloads and external responses. Use strict schemas at HTTP boundaries, never `as`.
- HTTP routes and MCP tools return explicit DTOs, never database rows. Errors carry safe messages
  without credentials, headers or payloads.
- `src/core/` holds what every module shares (HTTP plumbing, access guard, events, registries,
  vault, audit, network policy); it never imports `src/modules/`.
- Each domain lives in `src/modules/<domain>/` with its routes (`*.routes.ts`), MCP tools
  (`*.mcp.ts`) and proposal handlers (`*.proposals.ts`). Other code imports a module only through
  its `index.ts`; oxlint enforces this ([ADR 0049](../../docs/decisions/0049-backend-vertical-modules-and-registries.md)).
- Every route declares `config.access`; a route without it stops the application.
- Routes parse, authorize and translate; SQL and business rules stay in the module's other files.
- External calls use the shared destination and transport policy: validated and pinned DNS, no
  redirects, TLS validation, timeouts and size limits. Private networks need explicit opt-in.
- MCP runs over local stdio (which opens the database and vault directly) and stateless HTTP. Both
  authenticate agent tokens by scope; the web session does not protect them. It queries and creates
  proposals only: never allow an agent to approve its own change.
- Operations that are one business decision share one SQLite transaction.
- Tests use temporary databases and mocked transports, never live services.
