/** The same trees on a phone, indented down the page so nothing scrolls sideways. */
import type { Topology } from '@homora/contracts';
import type { InternetStatus } from '@/features/monitoring/network/index';
import { t } from '@/i18n';
import { BranchToggle } from './branch-toggle';
import { GroupButton } from './group-button';
import { NodeButton } from './node-box';
import { InternetNode } from './internet-node';
import type { Item } from './tree';

/** Deeper levels stop indenting: the names need the width more than the depth needs showing. */
const INDENT_LEVELS = 4;

export function TopologyOutline({
  view,
  items,
  internet,
  internetState,
  selected,
  onSelect,
  onToggle,
}: {
  view: Topology['view'];
  items: readonly Item[];
  /** The internet standing apart, while nobody has said where it enters. */
  internet: InternetStatus | null;
  internetState: string;
  selected: string | null;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
}) {
  const children = new Map<string | null, Item[]>();
  for (const item of items) {
    const held = children.get(item.parent);
    if (held) held.push(item);
    else children.set(item.parent, [item]);
  }
  const render = (parent: string | null, level: number) => {
    const found = children.get(parent);
    if (!found) return null;
    return (
      <ul
        className={
          level > 0 && level <= INDENT_LEVELS
            ? 'm-0 flex list-none flex-col gap-1.5 border-l pl-3'
            : 'm-0 flex list-none flex-col gap-1.5 p-0'
        }
      >
        {found.map((item) => (
          <li key={item.id} className="flex min-w-0 flex-col gap-1.5">
            {item.kind === 'node' ? (
              <div className="flex min-w-0 items-center gap-1.5">
                <NodeButton
                  item={item}
                  internetState={internetState}
                  selected={selected === item.node.id}
                  onSelect={onSelect}
                  className="flex-1"
                />
                <BranchToggle item={item} className="shrink-0" />
              </div>
            ) : (
              <GroupButton item={item} onToggle={onToggle} className="w-full" />
            )}
            {item.kind === 'node' ? render(item.id, level + 1) : null}
          </li>
        ))}
      </ul>
    );
  };
  return (
    <div
      role="group"
      aria-label={t('topo.diagram', { view: t(`topo.view.${view}`) })}
      className="flex min-w-0 flex-col gap-1.5"
    >
      {internet ? <InternetNode status={internet} /> : null}
      {render(null, 0)}
    </div>
  );
}
