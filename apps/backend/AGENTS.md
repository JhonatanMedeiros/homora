# Backend

The trusted boundary: authentication, authorization, validation, business rules, integrations and
persistence. Module map: [architecture](../../docs/architecture.md#module-map).

- Validate everything that enters: bodies, params, query strings, environment, stored JSON, vault
  payloads and external responses. Use strict schemas at HTTP boundaries, never `as`.
- HTTP routes and MCP tools return explicit DTOs, never database rows. Errors carry safe messages
  without credentials, headers or payloads.
- `routes/` parses, authorizes and translates; business rules live in the capability folder.
  Import capability folders that have an `index.ts` through it; oxlint enforces this.
- SQL stays in capability modules, not in routes, and new or moved queries validate their rows
  ([ADR 0040](../../docs/decisions/0040-data-access-and-capability-folders.md)).
- External calls use the shared destination and transport policy: validated and pinned DNS, no
  redirects, TLS validation, timeouts and size limits. Private networks need explicit opt-in.
- MCP runs over local stdio (which opens the database and vault directly) and stateless HTTP. Both
  authenticate agent tokens by scope; the web session does not protect them. It queries and creates
  proposals only: never allow an agent to approve its own change.
- Operations that are one business decision share one SQLite transaction.
- Tests use temporary databases and mocked transports, never live services.
