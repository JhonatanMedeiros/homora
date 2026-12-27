/** The drawing being edited, and how to undo what was done to it. Nothing here talks to a server. */
import type { Diagram, DiagramEdge, DiagramInput, DiagramNode } from '@homora/contracts';
import { editingHistory, type EditHistory as History } from './editing-history';

export type Drawing = { name: string; nodes: DiagramNode[]; edges: DiagramEdge[] };
export type Editing = History<Drawing>;
export type Change = (drawing: Drawing) => Drawing;
export type EditorAction =
  | { type: 'change'; change: Change }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'saved'; sent: Drawing; diagram: Diagram }
  | { type: 'load'; diagram: Diagram };

const history = editingHistory(({ name, nodes, edges }: Diagram) => ({ name, nodes, edges }));

export const openDrawing = (diagram: Diagram): Editing => history.open(diagram);

export function editDrawing(state: Editing, action: EditorAction): Editing {
  if (action.type === 'load') return history.open(action.diagram);
  return history.edit(
    state,
    action.type === 'saved' ? { type: 'saved', sent: action.sent, stored: action.diagram } : action,
  );
}

export const newElementId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const patchNode =
  (id: string, patch: (node: DiagramNode) => Partial<DiagramNode>): Change =>
  (drawing) => ({
    ...drawing,
    nodes: drawing.nodes.map((node) =>
      node.id === id ? Object.assign({}, node, patch(node)) : node,
    ),
  });

export const moveNode = (id: string, dx: number, dy: number): Change =>
  dx === 0 && dy === 0
    ? (drawing) => drawing
    : patchNode(id, (node) => ({ x: node.x + dx, y: node.y + dy }));

export const relabelNode = (id: string, label: string) => patchNode(id, () => ({ label }));

export const resizeNode = (id: string, factor: number) =>
  patchNode(id, (node) => ({
    width: Math.min(4000, Math.max(80, Math.round(node.width * factor))),
    height: Math.min(4000, Math.max(48, Math.round(node.height * factor))),
  }));

export const addNode =
  (node: DiagramNode): Change =>
  (drawing) => ({ ...drawing, nodes: [...drawing.nodes, node] });

/** Takes a node off the drawing with its lines; the record it showed stays where it is. */
export const removeNode =
  (id: string): Change =>
  (drawing) => ({
    ...drawing,
    nodes: drawing.nodes.filter((node) => node.id !== id),
    edges: drawing.edges.filter((edge) => edge.from !== id && edge.to !== id),
  });

export const addEdge =
  (from: string, to: string): Change =>
  (drawing) => ({
    ...drawing,
    edges: [...drawing.edges, { id: newElementId(), from, to, label: '' }],
  });

export const relabelEdge =
  (id: string, label: string): Change =>
  (drawing) => ({
    ...drawing,
    edges: drawing.edges.map((edge) => (edge.id === id ? { ...edge, label } : edge)),
  });

export const removeEdge =
  (id: string): Change =>
  (drawing) => ({ ...drawing, edges: drawing.edges.filter((edge) => edge.id !== id) });

export const inputOf = (drawing: Drawing): DiagramInput => ({
  name: drawing.name,
  // Only what is stored travels; status and reference state are read, never written.
  nodes: drawing.nodes.map(({ id, kind, assetUid, monitorId, label, x, y, width, height }) => ({
    id,
    kind,
    assetUid,
    monitorId,
    label,
    x,
    y,
    width,
    height,
  })),
  edges: drawing.edges,
});
