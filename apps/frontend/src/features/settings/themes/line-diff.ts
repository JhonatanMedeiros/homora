export type DiffLine = { kind: 'same' | 'added' | 'removed'; text: string };

/** Above this many cells the two texts are shown as fully replaced instead of compared. */
const MAX_CELLS = 1_000_000;

const lines = (text: string) => (text === '' ? [] : text.replaceAll('\r\n', '\n').split('\n'));

/** The lines that stay, go and arrive between two texts (longest common subsequence). */
export function lineDiff(before: string, after: string): DiffLine[] {
  const a = lines(before);
  const b = lines(after);
  if (a.length * b.length > MAX_CELLS)
    return [
      ...a.map((text) => ({ kind: 'removed' as const, text })),
      ...b.map((text) => ({ kind: 'added' as const, text })),
    ];
  // common[i][j]: length of the longest common run of lines from a[i] and b[j] on.
  const common = Array.from({ length: a.length + 1 }, () =>
    Array.from<number>({ length: b.length + 1 }).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i -= 1)
    for (let j = b.length - 1; j >= 0; j -= 1)
      common[i]![j] =
        a[i] === b[j]
          ? common[i + 1]![j + 1]! + 1
          : Math.max(common[i + 1]![j]!, common[i]![j + 1]!);
  const diff: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      diff.push({ kind: 'same', text: a[i]! });
      i += 1;
      j += 1;
    } else if (i < a.length && (j >= b.length || common[i + 1]![j]! >= common[i]![j + 1]!)) {
      diff.push({ kind: 'removed', text: a[i]! });
      i += 1;
    } else {
      diff.push({ kind: 'added', text: b[j]! });
      j += 1;
    }
  }
  return diff;
}
