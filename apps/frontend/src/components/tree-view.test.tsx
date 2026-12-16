// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TreeView } from './tree-view';
import { arrangeTree, moveInTree, type TreeItem } from './tree-view-model';

afterEach(cleanup);

const items: TreeItem[] = [
  { id: 'home', parentId: null },
  { id: 'office', parentId: 'home' },
  { id: 'shelf', parentId: 'office' },
  { id: 'garage', parentId: 'home' },
  { id: 'lost', parentId: 'gone' },
];
/** Eight places, each inside the one before: the inventory's deepest nesting. */
const deep: TreeItem[] = Array.from({ length: 8 }, (_, index) => ({
  id: `l${index + 1}`,
  parentId: index ? `l${index}` : null,
}));

describe('the tree rows', () => {
  it('are depth first, keep sibling order and never drop an orphan', () => {
    expect(arrangeTree(items, new Set()).map((row) => [row.id, row.level])).toEqual([
      ['home', 1],
      ['office', 2],
      ['shelf', 3],
      ['garage', 2],
      ['lost', 1],
    ]);
  });

  it('go eight levels down and hide what is inside a closed branch', () => {
    expect(arrangeTree(deep, new Set()).at(-1)?.level).toBe(8);
    expect(arrangeTree(deep, new Set(['l2'])).map((row) => row.id)).toEqual(['l1', 'l2']);
  });

  it('move as a tree does', () => {
    const rows = arrangeTree(items, new Set(['office']));
    const [home, office] = rows;
    expect(moveInTree(rows, home!, 'ArrowUp')).toBeNull();
    expect(moveInTree(rows, home!, 'ArrowRight')).toEqual({ type: 'focus', id: 'office' });
    expect(moveInTree(rows, home!, 'ArrowLeft')).toEqual({ type: 'close' });
    expect(moveInTree(rows, office!, 'ArrowRight')).toEqual({ type: 'open' });
    expect(moveInTree(rows, office!, 'ArrowLeft')).toEqual({ type: 'focus', id: 'home' });
    expect(moveInTree(rows, office!, 'End')).toEqual({ type: 'focus', id: 'lost' });
    expect(moveInTree(rows, office!, 'x')).toBeNull();
  });
});

const item = (name: RegExp) => screen.getByRole('treeitem', { name });
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
const show = (onSelect = vi.fn<(id: string) => void>()) => {
  render(
    <TreeView
      label="Places"
      items={items}
      selected="office"
      onSelect={onSelect}
      renderItem={(id) => id}
    />,
  );
  return onSelect;
};

describe('the tree view', () => {
  it('has one tab stop and is worked by the arrow keys', () => {
    const onSelect = show();
    expect(screen.getAllByRole('treeitem').filter((row) => row.tabIndex === 0)).toEqual([
      item(/office/u),
    ]);
    expect(item(/office/u).getAttribute('aria-selected')).toBe('true');
    item(/office/u).focus();
    press('ArrowLeft');
    expect(item(/office/u).getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('treeitem', { name: /shelf/u })).toBeNull();
    press('ArrowRight');
    press('ArrowRight');
    expect(document.activeElement).toBe(item(/shelf/u));
    press('Home');
    expect(document.activeElement).toBe(item(/home/u));
    press('ArrowDown');
    press('Enter');
    expect(onSelect).toHaveBeenLastCalledWith('office');
    press('End');
    press(' ');
    expect(onSelect).toHaveBeenLastCalledWith('lost');
  });

  it('closes a branch from its chevron without selecting it', () => {
    const onSelect = show();
    fireEvent.click(item(/home/u).querySelector('[data-testid="tree-toggle"]')!);
    expect(screen.getAllByRole('treeitem')).toHaveLength(2);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
