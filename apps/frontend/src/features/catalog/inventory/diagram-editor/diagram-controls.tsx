import { DiagramAdd } from './diagram-add';
import { addNode } from './diagram-model';
import { DiagramToolbar } from '../diagram-views/index';
import type { ViewBox } from '../diagram-views/index';
import type { DiagramEditing } from '../diagram-views/index';

/** Adding elements, history and zoom. */
export function DiagramControls({
  editing,
  view,
  onAdded,
}: {
  editing: DiagramEditing;
  view: ViewBox;
  onAdded: (id: string) => void;
}) {
  const { drawing, change } = editing;
  return (
    <div className="flex flex-col gap-2">
      <DiagramAdd
        onAdd={(node) => {
          // Near the corner of what is on screen, stepped so two do not hide each other.
          const step = 40 + (drawing.nodes.length % 8) * 24;
          change(addNode({ ...node, x: Math.round(view.x) + step, y: Math.round(view.y) + step }));
          onAdded(node.id);
        }}
      />
      <DiagramToolbar
        {...editing}
        zoomIn={() => view.zoomBy(1.25)}
        zoomOut={() => view.zoomBy(0.8)}
        fit={() => view.fit(drawing.nodes)}
      />
    </div>
  );
}
