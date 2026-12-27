/**
 * What a network source says about its clients at one moment, normalized. This is individual data:
 * the host asks for it only with the connection's consent, never caches it and never puts it in a
 * summary. Anything the source does not state is null, never a guess.
 */
export type NetworkClientReading = {
  /** The source's own key for this client, the only thing that carries identity forward. */
  id: string;
  mac: string | null;
  hostname: string | null;
  address: string | null;
  linkType: 'unknown' | 'wired' | 'wifi';
  /** The source says it is connected now. Anything else is not presence. */
  online: boolean;
  accessPoint: { id: string; name: string | null } | null;
  band: '2.4' | '5' | '6' | null;
  signalDbm: number | null;
  signalPercent: number | null;
  /**
   * Bytes the source has counted for this client since it connected, from the client's side. Absent
   * when the source does not count them. They include local traffic, not only the internet.
   */
  traffic?: NetworkClientTraffic;
};

export type NetworkClientTraffic = {
  downloadBytes: number;
  uploadBytes: number;
  /** How long the client has been connected; null when the source does not say. */
  connectedSeconds: number | null;
};

export type NetworkAccessPointReading = {
  id: string;
  name: string;
  status: 'connected' | 'disconnected' | 'pending' | 'heartbeat-missed' | 'isolated' | 'unknown';
};

/** Why a reading does not cover every client. */
export type NetworkReadingGap =
  | 'truncated'
  | 'page-failed'
  | 'list-changed'
  | 'unreadable-items'
  | 'presence-unknown'
  | 'access-points-unavailable'
  | 'collection-disabled'
  | 'collection-unknown'
  | 'leases-unavailable'
  /** Signal and band from an optional undocumented read were missing or cut short. */
  | 'measures-unavailable';

export type NetworkClientsReading = {
  clients: NetworkClientReading[];
  /** Null when the source's list of access points could not be read. */
  accessPoints: NetworkAccessPointReading[] | null;
  /** Empty means the reading is complete. */
  gaps: NetworkReadingGap[];
  /** Kinds of connection this reading says nothing about: their count is unknown, not zero. */
  notObserved?: ('wired' | 'wireless')[];
};

/**
 * Why nothing could be read. An adapter's error may carry it as `networkFailure`; the host shows
 * its own words for it and never the source's.
 */
export type NetworkReadFailure =
  | 'auth'
  | 'refused'
  /** The source lacks what the reading needs, such as a package that is not installed. */
  | 'unsupported'
  | 'certificate'
  | 'rate-limited'
  | 'site'
  | 'unavailable'
  /** The reading exists for the type, and this connection has not turned it on. */
  | 'turned-off';
