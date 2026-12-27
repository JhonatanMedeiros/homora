/** The physical ports a router declares, as a source reports them and the screens show them. */

export const MAX_ROUTER_PORTS = 32;

/**
 * `no-link` is not a free port: the cable may lead to something switched off. A `disabled` port
 * cannot tell whether a cable is there, and `unread` is a declared port the source said nothing of.
 */
export const ROUTER_PORT_STATES = ['link', 'no-link', 'disabled', 'unread'] as const;
export type RouterPortState = (typeof ROUTER_PORT_STATES)[number];

export type RouterPort = {
  name: string;
  /** From the configuration in use; null whenever it cannot be told for sure. */
  role: 'wan' | 'lan' | null;
  state: RouterPortState;
  /** Negotiated speed of a port with link; null when not reported or there is no link. */
  speedMbps: number | null;
};

/**
 * `denied`, `absent` and `failed` say why the declared ports could not be read; `swconfig` is a
 * switch whose ports the source cannot see one by one, and `none` a system that declares none.
 */
const UNLISTED = ['swconfig', 'none', 'denied', 'absent', 'failed'] as const;
export type RouterPorts =
  | { status: 'ok'; ports: RouterPort[] }
  | { status: (typeof UNLISTED)[number] };

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

function parsePort(value: unknown): RouterPort | null {
  const port = record(value);
  if (!port) return null;
  const { name, role, speedMbps } = port;
  const state = ROUTER_PORT_STATES.find((known) => known === port.state);
  if (typeof name !== 'string' || !name || name.length > 15 || !state) return null;
  if (role !== null && role !== 'wan' && role !== 'lan') return null;
  if (speedMbps !== null && !(Number.isSafeInteger(speedMbps) && (speedMbps as number) > 0))
    return null;
  return { name, role, state, speedMbps: speedMbps as number | null };
}

/** What a source answered, checked where it is read; null when it is not this shape. */
export function parseRouterPorts(value: unknown): RouterPorts | null {
  const data = record(value);
  if (!data) return null;
  const unlisted = UNLISTED.find((status) => status === data.status);
  if (unlisted) return { status: unlisted };
  const { ports } = data;
  if (data.status !== 'ok' || !Array.isArray(ports)) return null;
  if (ports.length === 0 || ports.length > MAX_ROUTER_PORTS) return null;
  const parsed = ports.map((port) => parsePort(port)).filter((port) => port !== null);
  return parsed.length === ports.length ? { status: 'ok', ports: parsed } : null;
}
