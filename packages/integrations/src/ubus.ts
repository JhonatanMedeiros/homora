/**
 * The read calls Homora can make over OpenWrt's ubus (ADR 0076). The host builds every request
 * from this closed set: an adapter names a call and, for two of them, an interface. It cannot name
 * another object or method, pass other arguments or see the session.
 */
export type UbusReadCall =
  | { object: 'system'; method: 'board' }
  | { object: 'system'; method: 'info' }
  | { object: 'network.interface'; method: 'dump' }
  | { object: 'network.device'; method: 'status' }
  | { object: 'iwinfo'; method: 'devices' }
  | { object: 'iwinfo'; method: 'info'; device: string }
  | { object: 'iwinfo'; method: 'assoclist'; device: string }
  | { object: 'luci-rpc'; method: 'getDHCPLeases' }
  | { object: 'luci-rpc'; method: 'getBoardJSON' };

type NameOf<Call> = Call extends UbusReadCall ? `${Call['object']} ${Call['method']}` : never;
export type UbusCallName = NameOf<UbusReadCall>;

/**
 * `denied` is the router's access list refusing the call, `absent` an object or method that does
 * not exist there (a package is missing) and `failed` any other ubus status.
 */
export type UbusResult =
  | { status: 'ok'; data: unknown }
  | { status: 'denied' | 'absent' | 'failed' };

export type UbusTransport = (call: UbusReadCall) => Promise<UbusResult>;
