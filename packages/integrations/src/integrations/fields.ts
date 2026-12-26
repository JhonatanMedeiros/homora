import type { ManifestField } from '../integration-manifest.js';

/**
 * A public on/off field. It is off unless a stored connection has exactly `true`.
 * It cannot be required or given a default: callers pass the label, help and optional warning.
 */
export const booleanField = (
  field: Pick<ManifestField, 'key' | 'label'> &
    Partial<Pick<ManifestField, 'labelKey' | 'help' | 'warning' | 'warningKey' | 'errorCode'>>,
): ManifestField => ({
  ...field,
  kind: 'boolean',
  required: false,
});

/** Shared defaults for the address field of a built-in integration. */
export const urlField = (over: Partial<ManifestField> = {}): ManifestField => ({
  key: 'url',
  kind: 'url',
  label: 'Service URL',
  labelKey: 'connections.url',
  placeholderKey: 'connections.urlPlaceholder',
  required: true,
  maxLength: 2048,
  ...over,
});
