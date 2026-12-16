import { useState } from 'react';
import type { Diagram } from '@homora/contracts';
import { t } from '@/i18n/index';
import { DiagramCanvas, type Selection } from './diagram-canvas';
import { DiagramControls } from './diagram-controls';
import { DiagramInspector } from './diagram-inspector';
import { moveNode, removeNode } from './diagram-model';
import { DiagramOutline } from '../diagram-views/index';
import { DiagramStatus } from '../diagram-views/index';
import { useViewBox } from '../diagram-views/index';
import { useDiagramEditor } from '../diagram-views/index';

export function DiagramEditor({ diagram }: { diagram: Diagram }) {
  const editing = useDiagramEditor(diagram);
  const view = useViewBox();
  const [selection, setSelection] = useState<Selection>(null);
  const { drawing, change } = editing;
  return (
    <div className="flex flex-col gap-4">
      <DiagramStatus editing={editing} />
      <p className="text-sm text-muted-foreground">{t('inventory.diagrams.drawnNotice')}</p>
      <DiagramControls
        editing={editing}
        view={view}
        onAdded={(id) => setSelection({ type: 'node', id })}
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <DiagramCanvas
          drawing={drawing}
          view={view}
          selection={selection}
          onSelect={setSelection}
          onMove={(id, dx, dy) => change(moveNode(id, dx, dy))}
          onRemove={(id) => change(removeNode(id))}
        />
        <DiagramInspector drawing={drawing} selection={selection} onChange={change} />
      </div>
      <DiagramOutline drawing={drawing} selection={selection} onSelect={setSelection} />
    </div>
  );
}
