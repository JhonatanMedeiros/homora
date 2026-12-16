# ADR 0058: MCP lists only the tools its token may call

Status: accepted.

`tools/list` returned all 96 tools to every token, so a token with only `services:read` received
the full input schema of every `propose_*` tool. Each handler already checked its scopes, but the
list advertised tools that would refuse the call. Issue #554 changes what is listed; it does not
change what is allowed.

- **Each tool declares who may see it where it is registered.** `registerMcpTool` in
  `core/mcp-registry.ts` requires a `scopes` field: a list (every scope is needed) or
  `{ anyOf }` (any one of them is enough, used for tools open to any proposal scope). A tool
  cannot be registered without one. `get_homora_capabilities` reads these declarations, so there
  is no second map to drift.
- **The listing is filtered per request.** Both transports build a server for one token: HTTP
  per request, stdio at start-up. The listing checks the scopes when it is requested, so a revoked
  or rotated token sees the change on its next call. The definitions are converted exactly as the
  SDK converts them: a token that holds every scope receives the same list as before.
- **Handlers keep their own checks.** A tool the token cannot see still answers an unauthorized
  result when called by name, as before. Declarations and handler checks are compared by tests that
  call each tool that needs no arguments with a token holding its declared scopes, and with one
  holding none of them.
- **Agents still only propose.** Listing a propose tool gives no approval right; approval stays in
  the web review, as in [ADR 0014](0014-mcp-agent-proposal-boundaries.md).

## Measured size

The JSON `tools` result of `tools/list`, in bytes, before and after this change:

| Token              | Before            | After             |
| ------------------ | ----------------- | ----------------- |
| `services:read`    | 59,123 (96 tools) | 8,121 (22 tools)  |
| `proposals:create` | 59,123 (96 tools) | 6,472 (8 tools)   |
| every scope        | 59,123 (96 tools) | 59,123 (96 tools) |

Issue #556 uses these numbers to decide whether a compact mode is still worth building.

## Consequences

- Adding a tool means declaring its scopes. A missing or empty declaration does not compile.
- Changing a tool's scopes changes what the agent sees, and the capability tests show it.
- A tool's scope declaration is a listing decision. Its handler still enforces the scope it needs,
  and a mismatch between the two is what the tests catch.
