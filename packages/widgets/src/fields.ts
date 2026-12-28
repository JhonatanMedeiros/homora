/**
 * The information a widget can leave out. What is stored is what a person hid, never what they kept,
 * so information added by a later version shows up by itself. A published id is never renamed.
 */

/** `label` is a message key; a manifest integration may give plain English text instead. */
export type WidgetField = { id: string; label: string };

export const HIDDEN_FIELDS_KEY = 'hiddenFields';
const MAX_HIDDEN = 64;
const FIELD_ID = /^[a-z][a-zA-Z0-9-]{0,39}$/;

/** Throws on a declaration that could not be stored or told apart. */
export function assertFields(type: string, fields: readonly WidgetField[]): void {
  const ids = fields.map((field) => field.id);
  if (ids.some((id) => !FIELD_ID.test(id)) || new Set(ids).size !== ids.length)
    throw new Error(`Invalid widget fields: ${type}`);
}

/**
 * The declared ids among `value`, in declaration order; null when it is not a list of ids. Unknown ids
 * are dropped, so a configuration written by another version still loads.
 */
export function readHiddenFields(fields: readonly WidgetField[], value: unknown): string[] | null {
  if (value === undefined) return [];
  if (
    !Array.isArray(value) ||
    value.length > MAX_HIDDEN ||
    !value.every((id) => typeof id === 'string' && FIELD_ID.test(id))
  )
    return null;
  const hidden = new Set(value);
  return fields.flatMap(({ id }) => (hidden.has(id) ? [id] : []));
}

/** Which information a configuration keeps on screen. */
export function shownFields(config: unknown): (id: string) => boolean {
  const hidden =
    config && typeof config === 'object'
      ? (config as { hiddenFields?: unknown }).hiddenFields
      : undefined;
  return Array.isArray(hidden) ? (id) => !hidden.includes(id) : () => true;
}

/** Wraps a configuration parser so that it never has to know about hidden information. */
export function parseWithHiddenFields<Config>(
  fields: readonly WidgetField[],
  parse: (value: unknown) => Config | null,
): (value: unknown) => Config | null {
  return (value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return parse(value);
    if (!Object.hasOwn(value, HIDDEN_FIELDS_KEY)) return parse(value);
    const { hiddenFields, ...rest } = value as Record<string, unknown>;
    const hidden = readHiddenFields(fields, hiddenFields);
    const config = parse(rest);
    if (hidden === null || config === null) return null;
    return hidden.length > 0 ? { ...config, [HIDDEN_FIELDS_KEY]: hidden } : config;
  };
}
