# Read-only REST API

Use an agent token to read Homora from a script or home automation sensor. Create a token under **Manage → Agents**, granting only the read scopes needed. Tokens work for MCP as well as REST; protect them like passwords. The API does not accept browser sessions or provide write operations.

```sh
export TOKEN='YOUR_TOKEN'
curl -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/v1/status
```

A generic REST sensor can poll `/api/v1/status` with the `Authorization: Bearer <token>` header and read `counts.down` or `canMeasure` from the JSON. Keep the token in the automation system's secret store. `services:read` grants status and services; `probes:read` grants probes; `incidents:read` grants incidents. `GET /api/v1/openapi.json` documents all endpoints and responses. For incidents, use `open=true`, `limit` (1–100) and the returned `nextBefore` as `before` for the next page. A revoked or rotated token stops working immediately. Requests are limited to 120 per token per minute and successful reads are recorded in activity.

Keep Homora and this API on networks you control. Internet exposure has not been secured or validated. The v1 contract permits additive changes with a minor version increase; incompatible changes require v2.
