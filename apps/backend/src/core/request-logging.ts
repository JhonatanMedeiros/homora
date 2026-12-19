import { LogController, type FastifyReply, type FastifyRequest } from 'fastify';
import { isQuietRequest } from './logger.js';

export const SLOW_REQUEST_MS = 1_000;
const USER_AGENT_MAX = 200;

declare module 'fastify' {
  interface FastifyRequest {
    /** Set once a device token is accepted. A random id, unrelated to the token itself. */
    deviceId?: string;
  }
}

/** Reads the screens and devices repeat all the time; their successes only matter when debugging. */
const polledPaths = new Set(['/api/inbox', '/api/proposals', '/api/device/status']);

const ownClient =
  /^Homora(Phone|Watch|Agent)\/(\d{1,6}\.\d{1,6}\.\d{1,6}(?:-[0-9A-Za-z.-]{1,40})?)(?=\s|$)/;

/**
 * Who made the request, as far as it says. A `User-Agent` is free to claim anything, so this is for
 * diagnosis only and never decides access.
 */
export function requestClient(userAgent: string | undefined, path: string) {
  const own = ownClient.exec(userAgent ?? '');
  if (own) return { client: own[1].toLowerCase(), clientVersion: own[2] };
  if (path === '/mcp') return { client: 'mcp' };
  return { client: userAgent?.startsWith('Mozilla/') ? 'web' : 'unknown' };
}

function levelOf(method: string, path: string, status: number, ms: number) {
  if (status >= 500) return 'error';
  if (status >= 400 || ms >= SLOW_REQUEST_MS) return 'warn';
  return method === 'GET' && polledPaths.has(path) ? 'debug' : 'info';
}

/** One line per request, written when it ends, with everything needed to read it on its own. */
export class RequestLog extends LogController {
  constructor() {
    super({ disableRequestLogging: isQuietRequest });
  }

  override incomingRequest() {}

  override requestCompleted(error: Error | null, request: FastifyRequest, reply: FastifyReply) {
    if (this.isLogDisabled(request)) return;
    const path = request.url.split('?')[0];
    const ms = reply.elapsedTime;
    const userAgent = request.headers['user-agent'];
    const fields = {
      req: request,
      res: reply,
      route: request.routeOptions.url,
      responseTime: ms,
      ...requestClient(userAgent, path),
      deviceId: request.deviceId,
      ...(reply.log.level === 'debug' && { userAgent: userAgent?.slice(0, USER_AGENT_MAX) }),
    };
    if (error) return reply.log.error({ ...fields, err: error }, 'request errored');
    reply.log[levelOf(request.method, path, reply.statusCode, ms)](
      fields,
      ms >= SLOW_REQUEST_MS ? 'slow request' : 'request completed',
    );
  }
}
