import type {
  McpServer,
  RegisteredTool,
  ToolCallback,
} from '@modelcontextprotocol/sdk/server/mcp.js';
import { normalizeObjectSchema } from '@modelcontextprotocol/sdk/server/zod-compat.js';
import type { AnySchema, ZodRawShapeCompat } from '@modelcontextprotocol/sdk/server/zod-compat.js';
import { toJsonSchemaCompat } from '@modelcontextprotocol/sdk/server/zod-json-schema-compat.js';
import { ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';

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

/**
 * The scopes that let a token see a tool: every scope of a list, or any scope of `{ anyOf }`.
 * Handlers still authorize each call, so a tool the token cannot see answers the same unauthorized
 * result when it is called by name.
 */
export type ToolAccess = readonly string[] | { readonly anyOf: readonly string[] };

type ToolConfig = {
  title?: string;
  description?: string;
  inputSchema?: ZodRawShapeCompat | AnySchema;
  outputSchema?: ZodRawShapeCompat | AnySchema;
  annotations?: ToolAnnotations;
  _meta?: Record<string, unknown>;
};

const declarations = new WeakMap<
  McpServer,
  { name: string; access: ToolAccess; tool: RegisteredTool }[]
>();

/**
 * Registers a tool and records the scopes that let a token list it. `scopes` is required, so a
 * tool cannot be registered without saying who may see it.
 */
export function registerMcpTool<
  OutputArgs extends ZodRawShapeCompat | AnySchema,
  InputArgs extends undefined | ZodRawShapeCompat | AnySchema = undefined,
>(
  server: McpServer,
  name: string,
  config: ToolConfig & {
    inputSchema?: InputArgs;
    outputSchema?: OutputArgs;
    scopes: ToolAccess;
  },
  callback: ToolCallback<InputArgs>,
): RegisteredTool {
  const { scopes, ...sdkConfig } = config;
  const tool = server.registerTool(name, sdkConfig, callback);
  declarations.set(server, [...(declarations.get(server) ?? []), { name, access: scopes, tool }]);
  return tool;
}

/** The declared access of every tool registered with `registerMcpTool`, in registration order. */
export function declaredTools(server: McpServer): readonly { name: string; access: ToolAccess }[] {
  return (declarations.get(server) ?? []).map(({ name, access }) => ({ name, access }));
}

/** Whether the scopes a token holds satisfy a tool's declared access. */
export function accessGranted(access: ToolAccess, holds: (scope: string) => boolean): boolean {
  if ('anyOf' in access) return access.anyOf.some((scope) => holds(scope));
  return access.every((scope) => holds(scope));
}

/**
 * Replaces the SDK's tools/list with one that lists only the tools `holds` admits. The listing is
 * built per request, so a rotated or revoked token takes effect on the next call. Each definition
 * is the one the SDK would list, so a token that sees every tool gets the same list as before.
 */
export function listTokenScopedTools(server: McpServer, holds: (scope: string) => boolean) {
  server.server.setRequestHandler(ListToolsRequestSchema, () => {
    const granted = new Map<string, boolean>();
    const holdsOnce = (scope: string) => {
      if (!granted.has(scope)) granted.set(scope, holds(scope));
      return granted.get(scope) ?? false;
    };
    return {
      tools: (declarations.get(server) ?? [])
        .filter(({ access }) => accessGranted(access, holdsOnce))
        .map(({ name, tool }) => toDefinition(name, tool)),
    };
  });
}

/** The definition the SDK lists for a tool; a copy of its conversion, kept in step with it. */
function toDefinition(name: string, tool: RegisteredTool) {
  const input = normalizeObjectSchema(tool.inputSchema);
  const output = normalizeObjectSchema(tool.outputSchema);
  return {
    name,
    title: tool.title,
    description: tool.description,
    inputSchema: input
      ? toJsonSchemaCompat(input, { strictUnions: true, pipeStrategy: 'input' })
      : { type: 'object', properties: {} },
    ...(output
      ? { outputSchema: toJsonSchemaCompat(output, { strictUnions: true, pipeStrategy: 'output' }) }
      : {}),
    annotations: tool.annotations,
    execution: tool.execution,
    // The SDK's own field name for the metadata it lists.
    // oxlint-disable-next-line eslint/no-underscore-dangle -- the SDK's field name
    _meta: tool._meta,
  };
}
