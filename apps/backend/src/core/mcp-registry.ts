import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

/** Registers one module's MCP tools on the server, given the context the application provides. */
export type McpToolModule<Context> = {
  /** The module that owns the tools, for errors and diagnostics. */
  readonly module: string;
  readonly register: (server: McpServer, context: Context) => void;
};

/** Declares a module's MCP tools. */
export function defineMcpTools<Context>(
  module: string,
  register: (server: McpServer, context: Context) => void,
): McpToolModule<Context> {
  return { module, register };
}

/**
 * Registers every module's tools on one server, in the given order, which is the order tools are
 * listed to agents. A tool name is unique across modules: the SDK refuses a duplicate, and the
 * error names the module that tried to add it.
 */
export function registerMcpModules<Context>(
  server: McpServer,
  context: Context,
  modules: readonly McpToolModule<Context>[],
) {
  for (const { module, register } of modules) {
    try {
      register(server, context);
    } catch (error) {
      throw new Error(`MCP tools of module ${module} could not be registered`, { cause: error });
    }
  }
}
