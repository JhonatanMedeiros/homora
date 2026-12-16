/**
 * `scoped` lists every tool the token's scopes allow. `compact` lists only `find_tools` and
 * `call_tool`, which reach the same tools for clients that work better with a short list.
 */
export type McpToolSurface = 'scoped' | 'compact';

/** An absent setting is the scoped surface; any value other than `compact` is refused. */
export function parseMcpToolSurface(value: unknown): McpToolSurface | undefined {
  if (value === undefined || value === '') return 'scoped';
  return value === 'compact' ? 'compact' : undefined;
}
