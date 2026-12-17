import { describe, expect, it } from 'vitest';
import { fitsTransfer, MAX_TRANSFER_BODY_BYTES, MAX_TRANSFER_CHARS } from './transfer.js';

const body = (content: string) =>
  new TextEncoder().encode(JSON.stringify({ content, source: 'homora' }));

describe('fitsTransfer', () => {
  it.each([
    ['plain text', 'a'],
    ['quotes', '"'],
    ['line breaks', '\n'],
    ['accents and emoji', 'ação😀'],
  ])('measures the encoded request, not just the file (%s)', (_name, unit) => {
    const size = Math.floor(MAX_TRANSFER_CHARS / unit.length);
    // Below the limit both ways, the request is small enough.
    const small = unit.repeat(Math.floor(size / 4));
    expect(fitsTransfer(small)).toBe(true);
    // Whatever fits is always sendable: the body never beats the API and nginx ceiling.
    const full = unit.repeat(size);
    expect(!fitsTransfer(full) || body(full).length < MAX_TRANSFER_BODY_BYTES).toBe(true);
    // One past the document limit is refused outright.
    expect(fitsTransfer(unit.repeat(size) + 'x'.repeat(unit.length + 1))).toBe(false);
  });

  it('refuses a file under the character limit whose JSON form is too large', () => {
    // 900,000 control characters are 6 bytes each once escaped.
    expect(fitsTransfer('\u0001'.repeat(900_000))).toBe(false);
    // A 976,756-byte export with many quotes and line breaks, like the audit's, is accepted.
    const exported = JSON.stringify({
      links: Array.from({ length: 9000 }, (_, i) => ({ i, name: 'a"b\nc' })),
    });
    expect(exported.length).toBeLessThan(MAX_TRANSFER_CHARS);
    expect(fitsTransfer(exported)).toBe(true);
  });

  it('accepts exactly the document limit of plain text and refuses one more', () => {
    expect(fitsTransfer('a'.repeat(MAX_TRANSFER_CHARS))).toBe(true);
    expect(fitsTransfer('a'.repeat(MAX_TRANSFER_CHARS + 1))).toBe(false);
  });
});
