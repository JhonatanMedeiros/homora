/** What nothing joins to anything: listed, so that no line has to be invented for it. */
import { useState } from 'react';
import { Button } from '@homora/ui/button';
import { Disclosure } from '@homora/ui/disclosure';
import type { TopologyNode } from '@homora/contracts';
import { t } from '@/i18n';
import { NodeIcon } from './node-icon';

const LOOSE_SHOWN = 40;

export function TopologyLoose({
  nodes,
  selected,
  onSelect,
}: {
  nodes: readonly TopologyNode[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const [shown, setShown] = useState(LOOSE_SHOWN);
  if (nodes.length === 0) return null;
  return (
    <Disclosure label={t('topo.loose', { count: nodes.length })} defaultOpen={nodes.length <= 12}>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0 pt-2">
        {nodes.slice(0, shown).map((node) => (
          <li key={node.id} className="min-w-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-node={node.id}
              aria-pressed={selected === node.id}
              onClick={() => onSelect(node.id)}
              className="max-w-full aria-pressed:border-primary aria-pressed:bg-primary/10 pointer-coarse:h-11"
            >
              <NodeIcon node={node} />
              <span className="truncate">{node.name}</span>
              {node.status === 'offline' ? (
                <span className="text-destructive">{t('topo.status.offline')}</span>
              ) : null}
            </Button>
          </li>
        ))}
      </ul>
      {nodes.length > shown ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="pointer-coarse:h-11"
          onClick={() => setShown(shown + LOOSE_SHOWN)}
        >
          {t('netdev.showMore', { count: nodes.length - shown })}
        </Button>
      ) : null}
    </Disclosure>
  );
}
