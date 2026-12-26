/**
 * The failure impact report (ADR 0080) as agents read it: codes, counts and local references. A
 * node has no name; a monitor or record is found through the tool whose scope lists it.
 */
import type { DatabaseSync } from 'node:sqlite';
import type { ImpactCause, ImpactEntry, ImpactNode, ImpactReport } from '@homora/contracts';
import { agentVisibleRefs, readImpact } from '../inventory/index.js';
import { monitorStates } from './monitor-states.js';

/** Tighter than the screen's, so one answer stays readable to an agent. */
export const AGENT_IMPACT_LIMITS = { causes: 5, listed: 15, evidence: 20 } as const;

const MONITOR_KEY = /^monitor:(\d+)$/u;

function cut<T>(list: readonly T[], limit: number, left: () => void) {
  if (list.length > limit) left();
  return list.slice(0, limit);
}

function projectImpact(db: DatabaseSync, report: ImpactReport) {
  const refs = new Map<string, string>();
  const ref = (key: string) => {
    let found = refs.get(key);
    if (!found) refs.set(key, (found = `n${refs.size + 1}`));
    return found;
  };
  let truncated = false;
  const left = () => {
    truncated = true;
  };
  const steps = (list: ImpactEntry['path']) =>
    list.map(({ relation, key }) => ({ relation, ref: ref(key) }));
  const entry = (item: ImpactEntry) => ({ ref: ref(item.key), path: steps(item.path) });
  const evidence = <Code extends string>(
    list: readonly { code: Code; key: string | null; count: number | null }[],
  ) =>
    cut(list, AGENT_IMPACT_LIMITS.evidence, left).map(({ code, key, count }) => ({
      code,
      ref: key === null ? null : ref(key),
      count,
    }));
  const cause = (item: ImpactCause) => ({
    kind: item.kind,
    confidence: item.confidence,
    strength: item.strength,
    ref: ref(item.key),
    host: steps(item.host),
    supporting: evidence(item.supporting),
    contrary: evidence(item.contrary),
    unknown: evidence(item.unknown),
    affected: cut(item.affected, AGENT_IMPACT_LIMITS.listed, left).map((value) => entry(value)),
    affectedTotal: item.affectedTotal,
  });
  const causes = cut(report.causes, AGENT_IMPACT_LIMITS.causes, left).map((item) => cause(item));
  const unexplained = cut(report.unexplained, AGENT_IMPACT_LIMITS.listed, left).map((item) =>
    entry(item),
  );

  const visible = agentVisibleRefs(
    db,
    report.nodes.flatMap((node) => (node.assetUid ? [node.assetUid] : [])),
  );
  const nodes = new Map(report.nodes.map((node) => [node.key, node]));
  const describe = ([key, local]: [string, string]) => {
    const node: ImpactNode | undefined = nodes.get(key);
    const monitor = MONITOR_KEY.exec(key)?.[1];
    return {
      ref: local,
      type: node?.type ?? null,
      state: node?.state ?? 'unknown',
      monitorId: monitor ? Number(monitor) : null,
      assetRef: node?.assetUid && visible.has(node.assetUid) ? node.assetUid : null,
    };
  };

  return {
    generatedAt: report.generatedAt,
    incidentId: report.incidentId,
    failing: report.failing,
    causes,
    unexplained,
    unexplainedTotal: report.unexplainedTotal,
    unrelated: report.unrelated,
    nodes: [...refs].map((item) => describe(item)),
    gaps: truncated ? [...new Set([...report.gaps, 'truncated' as const])] : report.gaps,
  };
}

export function readNetworkImpact(db: DatabaseSync, incidentId: number | null, now = Date.now()) {
  const report = readImpact(db, monitorStates(db), incidentId, now);
  return report && projectImpact(db, report);
}
