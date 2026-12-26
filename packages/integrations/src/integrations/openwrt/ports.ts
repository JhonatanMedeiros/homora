/**
 * Which of OpenWrt's network devices are the router's own ports, and what each is doing. A port is
 * only one that `board.json` declares under `lan` or `wan` (netifd's status lists bridges, VLANs,
 * tunnels and radios alike), and nothing of `board.json` but those names is kept.
 */
import { MAX_ROUTER_PORTS, type RouterPort, type RouterPorts } from '@homora/shared';
import {
  OpenWrtInvalid,
  deviceName,
  optionalRecord,
  record,
  type OpenWrtDevice,
  type OpenWrtInterface,
} from './contracts.js';

export type OpenWrtBoard = { swconfig: boolean; declared: string[] };

/** A dot names a VLAN device, never a port of the box. */
const PORT_NAME = /^[^.]+$/;
/**
 * Protocols of an Ethernet uplink. A cellular one (`qmi`, `ncm`, `modemmanager`...) names a modem
 * under `wan`, which is not a port.
 */
const PORT_PROTOCOLS = new Set([undefined, 'static', 'dhcp', 'dhcpv6', 'pppoe']);

/** `luci-rpc getBoardJSON`: the declared port names and whether a swconfig switch is in the way. */
export function parseBoard(data: unknown): OpenWrtBoard {
  const board = record(data);
  const network = optionalRecord(board.network);
  const declared = ['wan', 'lan'].flatMap((role) => {
    const entry = optionalRecord(network?.[role]);
    if (!entry || !PORT_PROTOCOLS.has(entry.protocol as string | undefined)) return [];
    const names: unknown[] = Array.isArray(entry.ports) ? entry.ports : [entry.device];
    return names.slice(0, MAX_ROUTER_PORTS).flatMap((item) => {
      const name = deviceName(item);
      return name && PORT_NAME.test(name) ? [name] : [];
    });
  });
  // An empty answer is a system without the file, not a router that declares no ports.
  if (Object.keys(board).length === 0) throw new OpenWrtInvalid();
  return { swconfig: optionalRecord(board.switch) !== null, declared: [...new Set(declared)] };
}

const VLAN_TYPES = new Set(['VLAN', '8021q', '8021ad']);

/** The VLAN a device carries: `8021q` devices say it, `name.vid` ones only in their name. */
function vlanOf(name: string, device: OpenWrtDevice) {
  if (device.parent && device.vid !== null) return { parent: device.parent, vid: device.vid };
  const named = /^(.+)\.(\d{1,4})$/.exec(name);
  return named ? { parent: named[1]!, vid: Number(named[2]) } : null;
}

/**
 * The ports a logical interface's device sits on: through VLANs and bridges, and nothing when it
 * cannot be told which members carry it.
 */
function portsUnder(
  name: string,
  devices: ReadonlyMap<string, OpenWrtDevice>,
  ports: ReadonlySet<string>,
  depth = 0,
): string[] {
  if (ports.has(name)) return [name];
  const device = devices.get(name);
  if (!device || depth > 3) return [];
  const down = (names: string[]) =>
    names.flatMap((member) => portsUnder(member, devices, ports, depth + 1));
  if (device.type && VLAN_TYPES.has(device.type)) {
    const vlan = vlanOf(name, device);
    if (!vlan) return [];
    const parent = devices.get(vlan.parent);
    if (parent?.type !== 'bridge') return down([vlan.parent]);
    // Only the bridge's VLAN table says which members carry one VLAN of it.
    const members = parent.vlans.find((entry) => entry.id === vlan.vid)?.ports;
    return members ? down(members) : [];
  }
  // With VLAN filtering the bridge device itself is on one VLAN, which its status does not name.
  return device.type === 'bridge' && device.vlans.length === 0 ? down(device.members) : [];
}

/** WAN is what carries a default route now, and LAN what sits under the `lan` interface. */
function rolesOf(
  interfaces: readonly OpenWrtInterface[],
  devices: ReadonlyMap<string, OpenWrtDevice>,
  ports: ReadonlySet<string>,
) {
  const under = (chosen: readonly OpenWrtInterface[]) =>
    new Set(
      chosen.flatMap((item) =>
        item.physicalDevice ? portsUnder(item.physicalDevice, devices, ports) : [],
      ),
    );
  const wan = under(interfaces.filter((item) => item.up && item.defaultRoute));
  const lan = under(interfaces.filter((item) => item.name === 'lan'));
  // Both at once, as on a router used as an access point, is no answer.
  return (name: string): RouterPort['role'] =>
    wan.has(name) === lan.has(name) ? null : wan.has(name) ? 'wan' : 'lan';
}

/** netifd confirms a port as a plain network device; a `devtype`, when given, has to agree. */
const isPort = (device: OpenWrtDevice) =>
  device.type === 'Network device' &&
  (device.devtype === null || device.devtype === 'dsa' || device.devtype === 'ethernet');

function stateOf(name: string, device: OpenWrtDevice | undefined): Omit<RouterPort, 'role'> {
  const unread = { name, state: 'unread' as const, speedMbps: null };
  if (!device || !device.present || device.up === null) return unread;
  if (!device.up) return { ...unread, state: 'disabled' as const };
  if (device.carrier === null) return unread;
  return device.carrier
    ? { name, state: 'link' as const, speedMbps: device.speedMbps }
    : { ...unread, state: 'no-link' as const };
}

export function routerPorts({
  board,
  devices,
  interfaces,
  wireless,
}: {
  board: OpenWrtBoard;
  devices: ReadonlyMap<string, OpenWrtDevice> | null;
  interfaces: readonly OpenWrtInterface[] | null;
  /** Names of the wireless interfaces, which are never ports. */
  wireless: readonly string[];
}): RouterPorts {
  if (board.swconfig) return { status: 'swconfig' };
  const known = devices ?? new Map<string, OpenWrtDevice>();
  // The CPU's own interface behind a DSA switch is not a socket on the box.
  const conduits = new Set([...known.values()].map((device) => device.conduit));
  const names = board.declared.filter((name) => {
    const device = known.get(name);
    if (conduits.has(name) || wireless.includes(name)) return false;
    // A device that is not there has no type to disagree with.
    return !device?.present || isPort(device);
  });
  if (names.length === 0) return { status: 'none' };
  const role = rolesOf(interfaces ?? [], known, new Set(names));
  return {
    status: 'ok',
    ports: [...names]
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
      .slice(0, MAX_ROUTER_PORTS)
      .map((name) => Object.assign(stateOf(name, known.get(name)), { role: role(name) })),
  };
}
