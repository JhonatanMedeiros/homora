/** A copy in the opposite order. The input stays unchanged. ES2022 has no `toReversed`. */
export function reversed<T>(values: readonly T[]): T[] {
  const copy: T[] = [];
  for (let index = values.length - 1; index >= 0; index -= 1) copy.push(values[index] as T);
  return copy;
}

/** The last item for which `match` is true. ES2022 has no `findLast`. */
export function findLast<T>(
  values: readonly T[],
  match: (value: T, index: number) => boolean,
): T | undefined {
  for (let index = values.length - 1; index >= 0; index -= 1) {
    const value = values[index];
    if (value !== undefined && match(value, index)) return value;
  }
  return undefined;
}
