import { expect, it } from 'vitest';
import { record, redo, startHistory, undo } from './studio-history';

it('walks back and forward, and forgets the redo steps after a new edit', () => {
  let history = record(record(startHistory('a'), 'b'), 'c');
  history = undo(history);
  expect(history.present).toBe('b');
  expect(redo(history).present).toBe('c');
  history = record(history, 'd');
  expect(history.future).toEqual([]);
  expect(undo(undo(history)).present).toBe('a');
  expect(undo(startHistory('a')).present).toBe('a');
});

it('keeps a run of edits to one field as a single step', () => {
  let history = record(startHistory('#000000'), '#100000', 'hex');
  history = record(history, '#110000', 'hex');
  expect(undo(history).present).toBe('#000000');
});

it('ignores an edit that changes nothing', () => {
  const history = startHistory({ blur: false });
  expect(record(history, { blur: false })).toBe(history);
});
