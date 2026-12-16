export type DiffToken = { id: string; kind: 'same' | 'removed' | 'added'; text: string };

const MAX_LCS_CELLS = 160_000;

function tokenize(text: string) {
  return text.match(/\S+|\s+/g) ?? [];
}

function mergeAdjacent(tokens: Omit<DiffToken, 'id'>[]): DiffToken[] {
  const merged: DiffToken[] = [];
  let offset = 0;
  for (const token of tokens) {
    const prev = merged.at(-1);
    if (prev && prev.kind === token.kind) {
      prev.text += token.text;
    } else {
      merged.push({ id: `${token.kind}:${offset}`, kind: token.kind, text: token.text });
    }
    offset += token.text.length;
  }
  return merged;
}

/** Word-level inline diff for prose and runbooks; falls back cleanly for very large documents. */
export function diffWords(
  before: string,
  after: string,
): {
  tokens: DiffToken[];
  added: number;
  removed: number;
} {
  if (before === after) {
    return {
      tokens: before ? [{ id: 'same:0', kind: 'same', text: before }] : [],
      added: 0,
      removed: 0,
    };
  }
  const a = tokenize(before);
  const b = tokenize(after);
  if (a.length * b.length > MAX_LCS_CELLS) {
    const tokens: DiffToken[] = [];
    if (before) tokens.push({ id: 'removed:0', kind: 'removed', text: before });
    if (after) tokens.push({ id: `added:${before.length}`, kind: 'added', text: after });
    return {
      tokens,
      added: b.filter((part) => part.trim() !== '').length,
      removed: a.filter((part) => part.trim() !== '').length,
    };
  }

  const rows = a.length + 1;
  const cols = b.length + 1;
  const dp = new Uint32Array(rows * cols);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i * cols + j] =
        a[i] === b[j]
          ? dp[(i + 1) * cols + (j + 1)]! + 1
          : Math.max(dp[(i + 1) * cols + j]!, dp[i * cols + (j + 1)]!);
    }
  }

  const raw: Omit<DiffToken, 'id'>[] = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      raw.push({ kind: 'same', text: a[i]! });
      i++;
      j++;
    } else if (dp[(i + 1) * cols + j]! >= dp[i * cols + (j + 1)]!) {
      raw.push({ kind: 'removed', text: a[i]! });
      if (a[i]!.trim() !== '') removed++;
      i++;
    } else {
      raw.push({ kind: 'added', text: b[j]! });
      if (b[j]!.trim() !== '') added++;
      j++;
    }
  }
  while (i < a.length) {
    raw.push({ kind: 'removed', text: a[i]! });
    if (a[i]!.trim() !== '') removed++;
    i++;
  }
  while (j < b.length) {
    raw.push({ kind: 'added', text: b[j]! });
    if (b[j]!.trim() !== '') added++;
    j++;
  }
  return { tokens: mergeAdjacent(raw), added, removed };
}
