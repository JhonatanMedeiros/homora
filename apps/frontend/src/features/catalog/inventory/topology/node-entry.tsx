/** One node of the list: what it is, what it is joined to and on whose word. */
import { Link } from 'react-router';
import type { TopologyLink, TopologyNode } from '@homora/contracts';
import { t } from '@/i18n';
import { IdentifyAccessPoint } from './add-link';
import { EndLink, RemoveDependency, Unidentify } from './link-actions';
import { rateText } from './link-rate';
import { NodeBadges } from './node-badges';
import { linkText, nodePath, originText, validityText } from './topology-text';

function NodeName({ node }: { node: TopologyNode }) {
  return (
    <Link
      to={nodePath(node)}
      className="font-medium break-words underline-offset-4 hover:underline pointer-coarse:py-2"
    >
      {node.name}
    </Link>
  );
}

function LinkEntry({
  link,
  from,
  to,
  reversed = false,
}: {
  link: TopologyLink;
  from: TopologyNode;
  to: TopologyNode;
  /** Read from the internet's side, which names where it enters. */
  reversed?: boolean;
}) {
  const other = reversed ? from : to;
  const sentence = reversed ? t('topo.link.internetAt', { name: from.name }) : linkText(link, to);
  const removable = link.kind === 'depends-on' && from.serviceId !== null && to.serviceId !== null;
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 border-l-2 pl-3">
      <div className="min-w-0">
        <p className="break-words">
          <Link to={nodePath(other)} className="underline underline-offset-4">
            {sentence}
          </Link>
          {link.label && link.kind !== 'address' ? ` (${link.label})` : ''}
        </p>
        <p className="text-xs text-muted-foreground">{originText(link)}</p>
        {link.traffic ? (
          <p className="text-xs tabular-nums">
            {t('topo.rate.source', {
              // Counters belong to one end of the link, which is named.
              rate: `${(link.traffic.node === from.id ? from : to).name}, ${rateText({
                ...link.traffic,
                minutes: 5,
                source: link.traffic.source.name,
              })}`,
              source: link.traffic.source.name,
            })}
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">{validityText(link)}</p>
        {link.conflicts.map((conflict) => (
          <p key={conflict} className="text-xs font-medium text-destructive">
            {t(`topo.conflict.${conflict}`)}
          </p>
        ))}
      </div>
      {link.linkId === null ? null : (
        <EndLink
          linkId={link.linkId}
          // From the internet's side the sentence already names the equipment.
          link={reversed ? sentence : `${from.name}: ${sentence}`}
        />
      )}
      {removable ? <RemoveDependency from={from} to={to} /> : null}
    </li>
  );
}

function AccessPoints({ node }: { node: TopologyNode }) {
  // The wrapper keeps the button at its own width inside the card's column.
  if (node.kind === 'access-point')
    return (
      <div>
        <IdentifyAccessPoint node={node} />
      </div>
    );
  return node.accessPoints.map((point) => (
    <div key={`${point.connectionId}:${point.key}`} className="flex flex-wrap items-center gap-2">
      <p className="text-sm text-muted-foreground">{t('topo.identified', { name: point.name })}</p>
      <Unidentify linkId={point.linkId!} name={point.name} />
    </div>
  ));
}

const NO_ENTRIES: readonly TopologyLink[] = [];

export function NodeEntry({
  node,
  links,
  incoming,
  nodes,
  entries = NO_ENTRIES,
}: {
  node: TopologyNode;
  /** Links that start at this node. */
  links: readonly TopologyLink[];
  /** Where the internet enters, listed in its own entry so each can be ended from there. */
  entries?: readonly TopologyLink[];
  /** The nodes whose links end here; each says the rest in its own entry. */
  incoming: readonly TopologyNode[];
  nodes: ReadonlyMap<string, TopologyNode>;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-xl border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="m-0 min-w-0 text-base">
          <NodeName node={node} />
        </h3>
        <NodeBadges node={node} />
      </div>
      {node.detail ? (
        <p className="text-sm break-words text-muted-foreground">{node.detail}</p>
      ) : null}
      {node.conflicts.map((conflict) => (
        <p key={conflict} className="text-sm">
          {t(`netdev.conflict.${conflict}`)}
        </p>
      ))}
      {node.unregistered > 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('topo.unregistered', { count: node.unregistered })}
        </p>
      ) : null}
      <AccessPoints node={node} />
      {links.length + entries.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {links.map((link) => (
            <LinkEntry key={link.id} link={link} from={node} to={nodes.get(link.to)!} />
          ))}
          {entries.map((link) => (
            <LinkEntry key={link.id} link={link} from={nodes.get(link.from)!} to={node} reversed />
          ))}
        </ul>
      ) : null}
      {entries.length === 0 && incoming.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-sm text-muted-foreground pointer-coarse:py-3">
            {t('topo.incoming', { count: incoming.length })}
          </summary>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-sm">
            {incoming.map((other) => (
              <li key={other.id}>
                <NodeName node={other} />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </li>
  );
}
