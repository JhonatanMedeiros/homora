// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { Diagram, DiagramNode } from '@homora/contracts';
import { queryClient } from '@/lib/server-state';
import { setLocale } from '@/i18n/index';
import {
  addEdge,
  editDrawing,
  moveNode,
  openDrawing,
  removeNode,
} from '../diagram-editor/diagram-model';
import { InventoryScreen } from '../screen';

const node = (id: string, more: Partial<DiagramNode> = {}): DiagramNode => ({
  id,
  kind: 'text',
  assetUid: null,
  monitorId: null,
  label: id,
  x: 0,
  y: 0,
  width: 180,
  height: 72,
  reference: null,
  observed: null,
  ...more,
});
const diagram: Diagram = {
  uid: 'synthetic-diagram',
  name: 'Office',
  version: 1,
  nodes: [
    node('nas', {
      kind: 'asset',
      label: 'NAS',
      reference: 'present',
      assetUid: 'synthetic-nas',
      observed: { status: 'available', stale: false, checkedAt: null },
    }),
    node('note', { label: 'Under the desk' }),
  ],
  edges: [],
};

describe('drawing history', () => {
  it('undoes and redoes, and drops the lines of a removed node', () => {
    const opened = openDrawing(diagram);
    const change = (state: typeof opened, step: ReturnType<typeof moveNode>) =>
      editDrawing(state, { type: 'change', change: step });
    const drawn = change(change(opened, addEdge('nas', 'note')), moveNode('nas', 16, 0));
    const removed = change(drawn, removeNode('note'));
    expect(removed.drawing.edges).toEqual([]);
    const back = editDrawing(removed, { type: 'undo' });
    expect(back.drawing.edges).toHaveLength(1);
    expect(editDrawing(back, { type: 'redo' }).drawing.nodes).toHaveLength(1);
    const start = [1, 2, 3].reduce((state) => editDrawing(state, { type: 'undo' }), removed);
    expect(start.drawing).toBe(start.saved);
  });
});

describe('diagram screen', () => {
  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.unstubAllGlobals();
  });

  it('moves and removes with the keyboard, lists what is drawn and saves only the drawing', async () => {
    setLocale('en');
    const sent: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, options?: { method?: string; body?: string }) => {
        if (options?.method === 'PUT') sent.push(JSON.parse(options.body!));
        const body = url.includes('/diagrams/')
          ? diagram
          : url.includes('/monitors')
            ? { monitors: [] }
            : { assets: [] };
        return { ok: true, status: 200, json: async () => body };
      }),
    );
    render(
      <MemoryRouter>
        <InventoryScreen
          view="diagram"
          params={{ uid: diagram.uid }}
          navigate={vi.fn<() => void>()}
        />
      </MemoryRouter>,
    );
    const nas = await screen.findByRole('button', {
      name: 'NAS. Equipment · Observed: Online',
    });
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save.hasAttribute('disabled')).toBe(true);

    fireEvent.keyDown(nas, { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('button', { name: /^Under the desk\. Note/ }), {
      key: 'Delete',
    });
    const elements = screen.getByRole('list', { name: 'Elements' });
    expect(within(elements).queryByText(/Under the desk/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(within(elements).getByText(/Under the desk/)).toBeTruthy();

    fireEvent.click(save);
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      version: 1,
      nodes: [{ id: 'nas', x: 16, assetUid: 'synthetic-nas' }, { id: 'note' }],
    });
    expect(JSON.stringify(sent[0])).not.toContain('observed');
  });
});
