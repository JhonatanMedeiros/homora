import { describe, expect, it } from 'vitest';
import { lineDiff } from './line-diff';

const marks = (before: string, after: string) =>
  lineDiff(before, after).map(({ kind, text }) => `${kind[0]}:${text}`);

describe('lineDiff', () => {
  it('keeps the common lines and marks the rest', () => {
    expect(marks('a\nb\nc', 'a\nc\nd')).toEqual(['s:a', 'r:b', 's:c', 'a:d']);
  });

  it('reads an empty text as no lines', () => {
    expect(marks('', 'a')).toEqual(['a:a']);
    expect(marks('a', '')).toEqual(['r:a']);
  });
});
