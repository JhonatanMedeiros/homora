import { useEffect, useReducer } from 'react';
import { inventoryDiagramRoutes, type Diagram, type DiagramNode } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import {
  editDrawing,
  inputOf,
  openDrawing,
  type Change,
  type Drawing,
} from '../diagram-editor/index';
import { useInventoryAction } from '../use-inventory';

/** What the server knows now about the references, shown over the drawing being edited. */
function withObserved(drawing: Drawing, latest: Diagram): Drawing {
  const known = new Map(latest.nodes.map((node) => [node.id, node]));
  return {
    ...drawing,
    nodes: drawing.nodes.map((node): DiagramNode => {
      const held = known.get(node.id);
      if (!held || held.assetUid !== node.assetUid || held.monitorId !== node.monitorId)
        return node;
      const label = node.reference === null ? node.label : held.label;
      return { ...node, label, reference: held.reference, observed: held.observed };
    }),
  };
}

export function useDiagramEditor(latest: Diagram) {
  const [state, dispatch] = useReducer(editDrawing, latest, openDrawing);
  const dirty = state.drawing !== state.saved;
  const save = useInventoryAction(
    async (sent: Drawing) => ({
      sent,
      diagram: await api.request(inventoryDiagramRoutes.save, {
        params: { uid: latest.uid },
        body: { ...inputOf(sent), version: state.version },
      }),
    }),
    {
      success: t('inventory.saved'),
      onSuccess: ({ sent, diagram }) => dispatch({ type: 'saved', sent, diagram }),
    },
  );
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  return {
    drawing: withObserved(state.drawing, latest),
    dirty,
    /** Someone else saved since this copy was opened. */
    outdated: latest.version > state.version,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    save,
    change: (change: Change) => dispatch({ type: 'change', change }),
    undo: () => dispatch({ type: 'undo' }),
    redo: () => dispatch({ type: 'redo' }),
    reload: () => {
      save.reset();
      dispatch({ type: 'load', diagram: latest });
    },
    submit: () => save.mutate(state.drawing),
  };
}
export type DiagramEditing = ReturnType<typeof useDiagramEditor>;
