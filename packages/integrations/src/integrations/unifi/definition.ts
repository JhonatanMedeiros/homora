import type { CodeDefinition } from '../../integration-manifest.js';
import { booleanField, urlField } from '../fields.js';

/** Site ids are UUIDs and are placed in the request path, so the form rejects anything else. */
const siteId = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';

export const unifiDefinition: CodeDefinition = {
  kind: 'code',
  type: 'unifi',
  label: 'UniFi Network',
  mark: 'UF',
  brandIcon: 'unifi',
  capabilities: ['network-summary'],
  fields: [
    urlField({
      httpsOnly: true,
      help: 'The HTTPS address of the UniFi console, with no path. The name must appear in the certificate. For a private certificate, attach its CA. A self-signed certificate can be attached itself. Homora uses the local integration API, not the cloud connector.',
      errorCode: 'https-url-required',
    }),
    {
      key: 'siteId',
      kind: 'text',
      label: 'Site ID',
      labelKey: 'unifi.siteId',
      help: 'The UUID of the one site to show. Homora checks it against the site list. There is no site picker.',
      required: true,
      maxLength: 36,
      pattern: siteId,
      errorCode: 'invalid-config',
    },
    {
      key: 'secret',
      kind: 'secret',
      label: 'API key',
      labelKey: 'unifi.apiKey',
      help: 'An API key for the local Network application. UniFi does not document a read-only key for this API, so the key may be allowed to change settings. Homora only sends GET.',
      required: true,
      maxLength: 512,
      errorCode: 'invalid-token',
    },
    booleanField({
      key: 'internalRead',
      label: 'Undocumented readings',
      labelKey: 'unifi.internalRead',
      help: 'Also reads signal, band and interface counters from paths Ubiquiti does not document. They can stop working after an update. Off, Homora uses only the official API.',
      warning:
        'These readings are not documented by Ubiquiti and can stop working after an update. The API key may be allowed to change settings, although Homora only reads.',
      warningKey: 'integration.unifi.internalRead.warning',
    }),
  ],
  widgetFields: [
    { id: 'version', label: 'unifi.version' },
    { id: 'clients', label: 'unifi.clients' },
    { id: 'devices', label: 'unifi.devices' },
    { id: 'ap', label: 'unifi.ap' },
    { id: 'switch', label: 'unifi.switch' },
    { id: 'gateway', label: 'unifi.gateway' },
  ],
  display: 'custom',
};
