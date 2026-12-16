import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  CHECK_TYPES,
  PROBE_NAME_MAX,
  ProbeValidationError,
  assertConnectivityReference,
  validateProbe,
  type Probe,
  type ProbeInput,
} from '@homora/shared';

/** A probe form plus the reference flag, which is not part of `ProbeInput` (ADR 0059). */
export type ProbeWrite = Partial<ProbeInput> & { connectivityReference?: boolean };

const probeRow = z
  .object({
    id: z.number(),
    name: z.string(),
    address: z.string().nullable(),
    checkType: z.enum(CHECK_TYPES),
    checkInterval: z.number().nullable(),
    expectedStatus: z.string().nullable(),
    checkMatch: z.string().nullable(),
    allowPrivate: z.number(),
    isPublic: z.number(),
    connectivityReference: z.number(),
    agentSourceId: z.string().nullable(),
    agentName: z.string().nullable(),
  })
  .strict();
type Row = z.infer<typeof probeRow>;

const COLUMNS = `m.id,m.name,m.check_url AS address,m.check_type AS checkType,m.check_interval AS checkInterval,
  m.expected_status AS expectedStatus,m.check_match AS checkMatch,m.allow_private AS allowPrivate,m.is_public AS isPublic,
  m.connectivity_reference AS connectivityReference,a.source_id AS agentSourceId,d.name AS agentName`;
/** A probe is a monitor that has no card; a remote agent's monitor is one too (ADR 0045). */
const PROBES = `FROM monitors m LEFT JOIN agent_monitors a ON a.monitor_id=m.id
  LEFT JOIN docker_push_sources d ON d.id=a.source_id
  WHERE m.check_type <> 'heartbeat' AND NOT EXISTS (SELECT 1 FROM services s WHERE s.id=m.id)`;

const toProbe = ({ agentSourceId, agentName, ...row }: Row): Probe => ({
  ...row,
  // An agent's monitor has no address in Homora: it stays on the agent's host.
  address: row.address ?? '',
  allowPrivate: Boolean(row.allowPrivate),
  isPublic: Boolean(row.isPublic),
  connectivityReference: Boolean(row.connectivityReference),
  agent: agentSourceId ? { sourceId: agentSourceId, name: agentName ?? '' } : null,
});

/** Omitted keeps the current flag. `true` is refused for an agent-fed probe. */
function referenceValue(input: ProbeWrite, agentFed: boolean, current: boolean) {
  if (input.connectivityReference === undefined) return current;
  const enabled = input.connectivityReference === true;
  if (enabled) assertConnectivityReference({ probe: true, agentFed });
  return enabled;
}

/** Monitors that exist on their own: checked, charted and alerted on, but not shown as a card. */
export function createProbeStore(sqlite: DatabaseSync) {
  const find = (id: number) => {
    const row = sqlite.prepare(`SELECT ${COLUMNS} ${PROBES} AND m.id=?`).get(id);
    return row === undefined ? undefined : probeRow.parse(row);
  };
  return {
    list(): Probe[] {
      return z
        .array(probeRow)
        .parse(sqlite.prepare(`SELECT ${COLUMNS} ${PROBES} ORDER BY m.name,m.id`).all())
        .map((row) => toProbe(row));
    },
    get(id: number): Probe | null {
      const row = find(id);
      return row ? toProbe(row) : null;
    },
    /** Throws `ProbeValidationError` for a form that is not valid. */
    create(input: ProbeWrite): Probe {
      const probe = validateProbe(input);
      const reference = referenceValue(input, false, false);
      const result = sqlite
        .prepare(
          'INSERT INTO monitors(name,check_type,check_interval,expected_status,check_match,check_url,allow_private,connectivity_reference) VALUES(?,?,?,?,?,?,?,?)',
        )
        .run(
          probe.name,
          probe.checkType,
          probe.checkInterval,
          probe.expectedStatus,
          probe.checkMatch,
          probe.address,
          probe.allowPrivate ? 1 : 0,
          reference ? 1 : 0,
        );
      return toProbe(find(Number(result.lastInsertRowid))!);
    },
    /** Null when there is no such probe (a card's monitor is not one). */
    update(id: number, input: ProbeWrite): Probe | null {
      const current = find(id);
      if (!current) return null;
      const reference = referenceValue(
        input,
        current.agentSourceId !== null,
        Boolean(current.connectivityReference),
      );
      if (current.agentSourceId) {
        // What an agent monitor checks belongs to the agent; only its name is the person's.
        const name = String(input.name ?? '').trim();
        if (!name || name.length > PROBE_NAME_MAX) throw new ProbeValidationError('invalid-name');
        sqlite
          .prepare('UPDATE monitors SET name=?,connectivity_reference=? WHERE id=?')
          .run(name, reference ? 1 : 0, id);
        return toProbe(find(id)!);
      }
      const probe = validateProbe(input);
      sqlite
        .prepare(
          'UPDATE monitors SET name=?,check_type=?,check_interval=?,expected_status=?,check_match=?,check_url=?,allow_private=?,connectivity_reference=? WHERE id=?',
        )
        .run(
          probe.name,
          probe.checkType,
          probe.checkInterval,
          probe.expectedStatus,
          probe.checkMatch,
          probe.address,
          probe.allowPrivate ? 1 : 0,
          reference ? 1 : 0,
          id,
        );
      return toProbe(find(id)!);
    },
    /** Removes the probe and, by cascade, its whole history. */
    remove(id: number): boolean {
      if (!find(id)) return false;
      sqlite.prepare('DELETE FROM monitors WHERE id=?').run(id);
      return true;
    },
  };
}

export type ProbeStore = ReturnType<typeof createProbeStore>;
