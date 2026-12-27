/**
 * OpenWrt's ubus over HTTPS (ADR 0076). Every request is a POST, so the host owns all of it: the
 * path, the body, the login and the session. A caller can only pick one of the reads below.
 */
import type {
  UbusCallName,
  UbusResult,
  UbusTransport,
  IntegrationRegistration,
} from '@homora/integrations/backend';
import { getAuthorizedResponse } from '../../core/network/index.js';
import type { ConnectionData, Credentials } from './connections/index.js';

/** The whole of what can be read, with the largest answer accepted for each. */
export const UBUS_READS: Readonly<
  Record<UbusCallName, { maxBodyBytes: number; device?: boolean }>
> = {
  'system board': { maxBodyBytes: 65_536 },
  'system info': { maxBodyBytes: 65_536 },
  'network.interface dump': { maxBodyBytes: 1_048_576 },
  'network.device status': { maxBodyBytes: 1_048_576 },
  'iwinfo devices': { maxBodyBytes: 65_536 },
  'iwinfo info': { maxBodyBytes: 65_536, device: true },
  'iwinfo assoclist': { maxBodyBytes: 1_048_576, device: true },
  'luci-rpc getDHCPLeases': { maxBodyBytes: 1_048_576 },
  'luci-rpc getBoardJSON': { maxBodyBytes: 65_536 },
};

const PATH = '/ubus';
/** The only session that exists before signing in; the router lets it call `session login`. */
const NO_SESSION = '0'.repeat(32);
const SESSION_ID = /^[0-9a-f]{32}$/;
/** A Linux interface name: at most 15 characters. */
const DEVICE_NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,14}$/;
/**
 * The longest a session is used, even while busy. The router extends a session on every call, so
 * without this a removed or changed login would keep reading for as long as Homora kept asking.
 */
export const UBUS_SESSION_MAX_MS = 300_000;
/** JSON-RPC errors of the router's web server. */
const ACCESS_DENIED = -32002;
const SESSION_NOT_FOUND = -32001;
const OBJECT_NOT_FOUND = -32000;
const METHOD_NOT_FOUND = -32601;
/** ubus status codes returned as the first item of a result. */
const STATUS_OK = 0;
const STATUS_METHOD_NOT_FOUND = 3;
const STATUS_NOT_FOUND = 4;
const STATUS_PERMISSION_DENIED = 6;

type Reply = { error: number } | { code: number; data: unknown };

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const invalid = () => new Error('Invalid JSON-RPC response.');
const signInFailed = () => new Error('Integration authentication failed.');
const notAllowed = () => new Error('Integration call not allowed.');

/** The request a call stands for, or nothing at all: this is the gate every read goes through. */
function planned(call: unknown) {
  if (!record(call)) throw notAllowed();
  const { object, method, device, ...rest } = call;
  const name = `${String(object)} ${String(method)}`;
  if (
    typeof object !== 'string' ||
    typeof method !== 'string' ||
    Object.keys(rest).length > 0 ||
    !Object.hasOwn(UBUS_READS, name)
  )
    throw notAllowed();
  const spec = UBUS_READS[name as UbusCallName];
  if (spec.device) {
    if (typeof device !== 'string' || !DEVICE_NAME.test(device)) throw notAllowed();
  } else if (device !== undefined) throw notAllowed();
  return {
    object,
    method,
    args: spec.device ? { device } : {},
    maxBodyBytes: spec.maxBodyBytes,
  };
}

function parseReply(body: string, id: number): Reply {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body) as unknown;
  } catch {
    throw invalid();
  }
  if (!record(parsed) || parsed.jsonrpc !== '2.0' || parsed.id !== id) throw invalid();
  const { error, result } = parsed;
  if (record(error) && Number.isSafeInteger(error.code)) return { error: error.code as number };
  if (!Array.isArray(result) || result.length > 2 || !Number.isSafeInteger(result[0]))
    throw invalid();
  return { code: result[0] as number, data: result[1] };
}

function resultOf(reply: Reply): UbusResult {
  if ('error' in reply) {
    if (reply.error === ACCESS_DENIED) return { status: 'denied' };
    if (reply.error === OBJECT_NOT_FOUND || reply.error === METHOD_NOT_FOUND)
      return { status: 'absent' };
    return { status: 'failed' };
  }
  if (reply.code === STATUS_OK) return { status: 'ok', data: reply.data ?? {} };
  if (reply.code === STATUS_PERMISSION_DENIED) return { status: 'denied' };
  if (reply.code === STATUS_METHOD_NOT_FOUND || reply.code === STATUS_NOT_FOUND)
    return { status: 'absent' };
  return { status: 'failed' };
}

export function createUbusTransport(
  data: ConnectionData,
  credentials: Credentials,
  profile: NonNullable<IntegrationRegistration['ubusSession']>,
  clock: () => number = Date.now,
): UbusTransport {
  let session: { id: string; expires: number } | undefined;
  let pending: Promise<string> | undefined;
  /** Calls a second session refused too, and until when that is taken as the access list. */
  const refused = new Map<string, number>();
  let sequence = 0;
  const origin = new URL(data.url).origin;
  const policy = { origins: [origin], allowPrivate: data.allowPrivate };

  async function send(params: unknown[], maxBodyBytes: number): Promise<Reply> {
    const id = ++sequence;
    const response = await getAuthorizedResponse(new URL(PATH, origin).href, policy, {
      jsonBody: JSON.stringify({ jsonrpc: '2.0', id, method: 'call', params }),
      // Every body carries the session or the password: never over plain HTTP.
      sensitiveBody: true,
      ca: credentials.ca,
      // A public certificate for the router's name must not get the password.
      exclusiveCa: true,
      maxBodyBytes,
    });
    if (response.status !== 200) throw new Error(`HTTP response ${response.status}.`);
    return parseReply(response.body, id);
  }

  async function signIn(): Promise<string> {
    const username = Object.hasOwn(data, profile.usernameKey)
      ? data[profile.usernameKey]
      : undefined;
    const password = credentials.secret;
    if (typeof username !== 'string' || !username || !password) throw signInFailed();
    const reply = await send(
      [NO_SESSION, 'session', 'login', { username, password }],
      // The answer lists everything the login may do; a broad login is longer than a narrow one.
      262_144,
    );
    if ('error' in reply ? reply.error === ACCESS_DENIED : reply.code === STATUS_PERMISSION_DENIED)
      throw signInFailed();
    if ('error' in reply || reply.code !== STATUS_OK || !record(reply.data)) throw invalid();
    const { ubus_rpc_session: id, expires } = reply.data;
    if (
      typeof id !== 'string' ||
      !SESSION_ID.test(id) ||
      id === NO_SESSION ||
      typeof expires !== 'number' ||
      !Number.isFinite(expires) ||
      expires <= 0
    )
      throw invalid();
    const lifetime = Math.min(expires * 1000, UBUS_SESSION_MAX_MS);
    session = { id, expires: clock() + lifetime - Math.min(5000, lifetime * 0.1) };
    return id;
  }

  /** One sign-in at a time, shared by the calls waiting for it. */
  function sessionId(): Promise<string> {
    if (session && session.expires > clock()) return Promise.resolve(session.id);
    pending ??= signIn().finally(() => {
      pending = undefined;
    });
    return pending;
  }

  return async (call) => {
    const { object, method, args, maxBodyBytes } = planned(call);
    const attempt = async () => {
      const id = await sessionId();
      return { id, reply: await send([id, object, method, args], maxBodyBytes) };
    };
    const name = `${object} ${method}`;
    const first = await attempt();
    let { reply } = first;
    if ('error' in reply && (reply.error === ACCESS_DENIED || reply.error === SESSION_NOT_FOUND)) {
      // The router answers the same for a lost session and a refused call: sign in again to tell,
      // unless a second session already refused this call.
      const known = reply.error === ACCESS_DENIED && (refused.get(name) ?? 0) > clock();
      if (!known && session?.id === first.id) session = undefined;
      if (session?.id !== first.id) {
        ({ reply } = await attempt());
        if ('error' in reply && reply.error === ACCESS_DENIED)
          refused.set(name, clock() + UBUS_SESSION_MAX_MS);
      }
    }
    if (!('error' in reply)) refused.delete(name);
    return resultOf(reply);
  };
}
