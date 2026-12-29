import type { CodeDefinition } from '../../integration-manifest.js';
import { urlField } from '../fields.js';

const printable = '[\\x21-\\x7e]+';

export const coolifyDefinition: CodeDefinition = {
  kind: 'code',
  type: 'coolify',
  label: 'Coolify',
  mark: 'CL',
  brandIcon: 'coolify',
  capabilities: ['inventory', 'resource-links'],
  inventoryDomain: 'resources',
  fields: [
    urlField({
      httpsOnly: true,
      allowPath: true,
      help: 'The address of your Coolify instance, or https://app.coolify.io for Coolify Cloud.',
      errorCode: 'https-url-required',
    }),
    {
      key: 'secret',
      kind: 'secret',
      label: 'API token',
      labelKey: 'connections.apiToken',
      required: true,
      maxLength: 512,
      pattern: printable,
      help: 'Create it in Keys & Tokens, API Tokens, with only the read permission. Limit it to the resources you want to show.',
      errorCode: 'invalid-token',
    },
  ],
  widgetFields: [
    { id: 'total', label: 'resources.stat.total' },
    { id: 'running', label: 'resources.stat.running' },
    { id: 'degraded', label: 'resources.stat.degraded' },
    { id: 'stopped', label: 'resources.stat.stopped' },
    { id: 'unknown', label: 'resources.stat.unknown' },
  ],
  display: 'custom',
};
