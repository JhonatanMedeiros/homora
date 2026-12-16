import type { DatabaseSync } from 'node:sqlite';
import type { HeartbeatEventInput } from '@homora/contracts';
import type { IncidentTransition } from '../incidents/index.js';

export type HeartbeatIngestionInput = {
  db: DatabaseSync;
  id: number;
  event: HeartbeatEventInput;
  now: number;
  transitions: IncidentTransition[];
};
