/** The boxes of the drawing: ordinary buttons placed where the layout put their nodes. */
import { Fragment } from 'react';
import { BranchToggle } from './branch-toggle';
import { GroupButton } from './group-button';
import { NodeButton } from './node-box';
import { NODE, type Item, type Point } from './tree';

export function DiagramBoxes({
  items,
  at,
  pad,
  height,
  internetState,
  selected,
  onSelect,
  onToggle,
}: {
  items: readonly Item[];
  at: ReadonlyMap<string, Point>;
  pad: number;
  height: number;
  internetState: string;
  selected: string | null;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
}) {
  return items.map((item) => {
    const point = at.get(item.id)!;
    const style = { left: point.x + pad, top: point.y + pad, width: NODE.width, height };
    if (item.kind === 'group')
      return (
        <GroupButton
          key={item.id}
          item={item}
          onToggle={onToggle}
          className="absolute"
          style={style}
        />
      );
    return (
      <Fragment key={item.id}>
        <NodeButton
          item={item}
          internetState={internetState}
          selected={selected === item.node.id}
          onSelect={onSelect}
          className="absolute"
          style={style}
        />
        {/* On the corner, not on the middle: the line and its bands leave from there. */}
        <BranchToggle
          item={item}
          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-coarse:-translate-y-3/4"
          style={{ left: style.left + NODE.width, top: style.top + height - 6 }}
        />
      </Fragment>
    );
  });
}
