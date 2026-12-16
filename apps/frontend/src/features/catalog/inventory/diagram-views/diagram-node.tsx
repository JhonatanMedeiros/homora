import { cn } from '@homora/ui/lib/utils';
import type { DiagramNode } from '@homora/contracts';
import type { KeyboardEvent, PointerEvent } from 'react';
import { nodeFacts, nodeTitle } from './diagram-text';

const STEPS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

type Props = {
  node: DiagramNode;
  selected: boolean;
  onSelect: () => void;
  onMove: (dx: number, dy: number) => void;
  onRemove: () => void;
  onPointerDown: (event: PointerEvent) => void;
};

/** One node: dragged with a pointer, or moved with the arrows once focused. */
export function DiagramNodeShape(props: Props) {
  const { node, selected } = props;
  const missing = node.reference === 'missing' || node.reference === 'archived';
  const onKeyDown = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (step)
      props.onMove(step[0] * (event.shiftKey ? 1 : 16), step[1] * (event.shiftKey ? 1 : 16));
    else if (event.key === 'Enter' || event.key === ' ') props.onSelect();
    else if (event.key === 'Delete' || event.key === 'Backspace') props.onRemove();
    else return;
    event.preventDefault();
  };
  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${nodeTitle(node)}. ${nodeFacts(node)}`}
      transform={`translate(${node.x} ${node.y})`}
      className="cursor-move outline-none [&:focus-visible>rect]:stroke-ring [&:focus-visible>rect]:stroke-[3]"
      onKeyDown={onKeyDown}
      onPointerDown={props.onPointerDown}
    >
      <rect
        width={node.width}
        height={node.height}
        rx={8}
        strokeDasharray={missing || node.kind === 'group' ? '6 4' : undefined}
        className={cn(
          'stroke-border',
          node.kind === 'group'
            ? 'fill-muted/40'
            : node.kind === 'text'
              ? 'fill-muted'
              : 'fill-card',
          selected && 'stroke-primary stroke-2',
        )}
      />
      <foreignObject width={node.width} height={node.height} className="pointer-events-none">
        <div className="flex h-full flex-col overflow-hidden p-2 text-sm leading-tight text-foreground select-none">
          <span
            className={cn(
              'break-words',
              node.kind === 'text' ? 'whitespace-pre-wrap' : 'font-medium',
            )}
          >
            {nodeTitle(node)}
          </span>
          {node.kind === 'asset' || node.kind === 'service' ? (
            <span className="text-xs text-muted-foreground">{nodeFacts(node)}</span>
          ) : null}
        </div>
      </foreignObject>
    </g>
  );
}
