export type PushSource = {
  id: string;
  name: string;
  revoked: number;
  receivedAt: number | null;
  stale: boolean;
  /** Set when container state is turned on for this source. */
  state?: { receivedAt: number | null };
};

export type SourceChange = 'revoke' | 'remove' | 'rotate';
