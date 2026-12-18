import type {
  FastifyInstance,
  FastifyReply,
  FastifyRequest,
  onRequestAsyncHookHandler,
  preHandlerHookHandler,
} from 'fastify';
import type { Access, BodyOf, ParamsOf, QueryOf, ResultOf, RouteContract } from '@homora/contracts';
import { errorBody, type ErrorCode } from './errors.js';

declare module 'fastify' {
  interface FastifyContextConfig {
    /** Who may call the route; see `@homora/contracts`. Required on every route. */
    access?: Access;
  }
}

export type RouteContext<C extends RouteContract> = {
  params: ParamsOf<C>;
  query: QueryOf<C>;
  body: BodyOf<C>;
  request: FastifyRequest;
  reply: FastifyReply;
};

/** A handler returns the success body, or the reply it already sent (an error, a redirect). */
export type ContractHandler<C extends RouteContract> = (
  context: RouteContext<C>,
) => ResultOf<C> | FastifyReply | Promise<ResultOf<C> | FastifyReply>;

export type ContractRouteOptions<C extends RouteContract = RouteContract> = {
  /**
   * Runs after the path parameters and query parse and before the body does, for routes that
   * answered a missing record or session before an invalid body. Returning the reply stops there.
   */
  guard?(
    context: Omit<RouteContext<C>, 'body'>,
  ): FastifyReply | undefined | Promise<FastifyReply | undefined>;
  onRequest?: onRequestAsyncHookHandler;
  preHandler?: preHandlerHookHandler;
  exposeHeadRoute?: boolean;
  bodyLimit?: number;
  /** The error body of this API; the web API answers a code and an English message. */
  errorBody?: (code: string) => unknown;
};

const webErrorBody = (code: string) => errorBody(code as ErrorCode);

/**
 * Registers a route from its contract: declares its access policy, parses the path parameters,
 * query and body before the handler runs, and parses the handler's result through the response
 * schema, so an undeclared field (a column, a secret) never reaches the client.
 */
export function registerRoute<C extends RouteContract>(
  app: FastifyInstance,
  contract: C,
  handler: NoInfer<ContractHandler<C>>,
  options: NoInfer<ContractRouteOptions<C>> = {},
) {
  const toBody = options.errorBody ?? webErrorBody;
  app.route({
    method: contract.method,
    url: contract.path,
    config: { access: contract.access },
    ...(options.exposeHeadRoute === undefined ? {} : { exposeHeadRoute: options.exposeHeadRoute }),
    ...(options.bodyLimit === undefined ? {} : { bodyLimit: options.bodyLimit }),
    ...(options.onRequest ? { onRequest: options.onRequest } : {}),
    ...(options.preHandler ? { preHandler: options.preHandler } : {}),
    async handler(request, reply) {
      const input = await parseInput(contract, options, toBody, request, reply);
      if (!input) return reply;
      const result = await handler({ ...input, request, reply });
      if (result === reply || reply.sent) return reply;
      if (contract.response === null) return reply.code(contract.status ?? 204).send();
      const parsed = contract.response.safeParse(result);
      if (!parsed.success) {
        // Only paths and issue codes are logged: the values may hold private data.
        request.log.error(
          {
            route: contract.path,
            issues: parsed.error.issues.map((issue) => ({ path: issue.path, code: issue.code })),
          },
          'response does not match its contract',
        );
        return reply.code(500).send(toBody('internal-error'));
      }
      return reply.code(contract.status ?? 200).send(parsed.data);
    },
  });
}

/**
 * Parses the path parameters, the query, then (after the guard) the body. Null once an error
 * reply is sent.
 */
async function parseInput<C extends RouteContract>(
  contract: C,
  options: ContractRouteOptions<C>,
  toBody: (code: string) => unknown,
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const invalid = contract.invalid ?? 'invalid-data';
  const invalidParams = contract.invalidParams ?? { status: 400, code: invalid };
  const params = contract.params ? contract.params.safeParse(request.params) : undefined;
  if (params && !params.success) {
    void reply.code(invalidParams.status).send(toBody(invalidParams.code));
    return null;
  }
  const query = contract.query ? contract.query.safeParse(request.query ?? {}) : undefined;
  if (query && !query.success) {
    void reply.code(400).send(toBody(invalid));
    return null;
  }
  const parsed = {
    params: (params?.data ?? {}) as ParamsOf<C>,
    query: (query?.data ?? {}) as QueryOf<C>,
  };
  if (options.guard) {
    const stop = await options.guard({ ...parsed, request, reply });
    if (stop === reply || reply.sent) return null;
  }
  const body = contract.body ? contract.body.safeParse(request.body) : undefined;
  if (body && !body.success) {
    void reply.code(400).send(toBody(invalid));
    return null;
  }
  return { ...parsed, body: body?.data as BodyOf<C> };
}
