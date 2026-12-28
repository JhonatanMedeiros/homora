/** The information a widget configuration hides; empty for anything else. */
export function hiddenFieldsOf(config: unknown): string[] {
  const hidden =
    config && typeof config === 'object'
      ? (config as { hiddenFields?: unknown }).hiddenFields
      : undefined;
  return Array.isArray(hidden) ? hidden.filter((id) => typeof id === 'string') : [];
}

/** The same configuration hiding `hidden`; with nothing hidden the key is left out. */
export function withHiddenFields(config: unknown, hidden: string[]): Record<string, unknown> {
  const rest = { ...(config && typeof config === 'object' ? config : {}) } as Record<
    string,
    unknown
  >;
  delete rest.hiddenFields;
  return hidden.length > 0 ? { ...rest, hiddenFields: hidden } : rest;
}
