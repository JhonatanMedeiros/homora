/** How the contract reads the fields of an answer it did not produce. */
export type Fields = Record<string, unknown>;

export const isObject = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null;
export const numberOr = <T>(value: unknown, fallback: T) =>
  typeof value === 'number' ? value : fallback;
export const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
