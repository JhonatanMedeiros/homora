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

Issue #556 used these numbers to decide to build a compact mode, described below. On the code of
#556, the scoped listing measures 59,195 bytes for every scope with the same 96 tools: the 72 bytes
above 59,123 come from the description of `list_probes`, which #563 changed to explain
`connectivityReference` (59,123 is the listing at #551, before #563). #556 leaves the scoped listing
unchanged.

## Compact mode (#556)

Some clients work better with a short list. Compact mode is a different shape of the same tools,
not a new capability: `tools/list` returns `find_tools` and `call_tool` only, and the tools are
reached through them.

- **Selection is explicit.** Streamable HTTP uses `/mcp?tools=compact`; any other `tools` value is
  refused with `invalid-query`. stdio uses `HOMORA_MCP_TOOLS=compact`; any other value stops the
  process at start-up. The default is the scoped listing above.
- **`find_tools` lists what the token may call.** It filters by the declared scopes. A query matches
  every word against the name, title and description, and returns the input schema and the kind
  (`read` for read-only tools, `propose` for the others). Without a query it returns names and
  titles only.
- **`call_tool` reaches tools through the registry only.** A name outside the registry answers
  `Tool <name> not found`. A registered tool is called through the SDK's own `tools/call` handler, so
  validation, dry run, review URL, audit and errors are those of a direct call. The refusal for a
  token without the scopes is the one the tool's handler gives, so a call through `call_tool` and a
  direct call answer identically; the tests compare them.
- **Governance does not change.** Agents still only read and create proposals
  ([ADR 0014](0014-mcp-agent-proposal-boundaries.md)). A direct call to a tool by name still works in
  compact mode, as it did before, and gets the same refusal as before when the scopes do not allow it.
- **Resources and prompts are unchanged.** The prompts name tools; in compact mode those names are
  still valid through `call_tool`, so their text does not change.

Measured `tools/list` size in compact mode, in bytes, for each of the three tokens above: 1,014
bytes (2 tools), the same for all three because the list does not depend on the scopes.

| Token              | Scoped (default)  | Compact         |
| ------------------ | ----------------- | --------------- |
| `services:read`    | 8,121 (22 tools)  | 1,014 (2 tools) |
| `proposals:create` | 6,472 (8 tools)   | 1,014 (2 tools) |
| every scope        | 59,195 (96 tools) | 1,014 (2 tools) |

## Consequences

- Adding a tool means declaring its scopes. A missing or empty declaration does not compile.
- Changing a tool's scopes changes what the agent sees, and the capability tests show it.
- A tool's scope declaration is a listing decision. Its handler still enforces the scope it needs,
  and a mismatch between the two is what the tests catch.
