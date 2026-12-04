/**
 * Route options that declare only an access policy, for routes not yet registered from a contract.
 * Spread them into larger options: `{ ...SESSION_ROUTE, bodyLimit }`.
 */
export const SESSION_ROUTE = { config: { access: 'session' } } as const;
export const PUBLIC_ROUTE = { config: { access: 'public' } } as const;
export const AUTH_FLOW_ROUTE = { config: { access: 'auth-flow' } } as const;
export const DEVICE_ROUTE = { config: { access: 'device' } } as const;
export const AGENT_MCP_ROUTE = { config: { access: 'agent-mcp' } } as const;
export const MACHINE_PUSH_ROUTE = { config: { access: 'machine-push' } } as const;
