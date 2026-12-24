import { Fragment } from 'react';
import { Link } from 'react-router';
import type { ImpactEntry, ImpactNode, ImpactStep } from '@homora/contracts';
import { t } from '@/i18n';
import { nodeName, nodePath } from './impact-text';

export type Nodes = ReadonlyMap<string, ImpactNode>;
type Context = { nodes: Nodes; onNavigate?: () => void };

export function NodeLink({ nodeKey, nodes, onNavigate }: Context & { nodeKey: string }) {
  const node = nodes.get(nodeKey);
  const name = nodeName(node, nodeKey);
  if (!node) return <span>{name}</span>;
  return (
    <Link
      to={nodePath(node)}
      onClick={onNavigate}
      className="rounded-sm font-medium break-words underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:items-center"
    >
      {name}
    </Link>
  );
}

/** The way from one thing to another, one relation at a time. */
export function Steps({
  label,
  steps,
  ...context
}: Context & { label: string; steps: ImpactStep[] }) {
  return (
    <p className="text-muted-foreground">
      {label}
      {steps.map((step) => (
        <Fragment key={`${step.relation}:${step.key}`}>
          {' '}
          {t(`impact.relation.${step.relation}`)} <NodeLink nodeKey={step.key} {...context} />
        </Fragment>
      ))}
    </p>
  );
}

const leadsToHost = (path: ImpactStep[]) =>
  path.some((step) => step.relation === 'linked-to' || step.relation === 'runs-on');

function Entry({ entry, ...context }: Context & { entry: ImpactEntry }) {
  const node = context.nodes.get(entry.key);
  const dependsOn = entry.path.filter((step) => step.relation !== 'reached-through');
  return (
    <li className="flex flex-col gap-1 border-b py-2 last:border-0">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <NodeLink nodeKey={entry.key} {...context} />
        {node && <span className="text-muted-foreground">{t(`impact.state.${node.state}`)}</span>}
      </p>
      {dependsOn.length > 0 && <Steps label={t('impact.path')} steps={dependsOn} {...context} />}
      {!leadsToHost(entry.path) && entry.host.length > 0 && (
        <Steps label={t('impact.runsOn')} steps={entry.host} {...context} />
      )}
    </li>
  );
}

export function ImpactEntries({ entries, ...context }: Context & { entries: ImpactEntry[] }) {
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {entries.map((entry) => (
        <Entry key={entry.key} entry={entry} {...context} />
      ))}
    </ul>
  );
}
