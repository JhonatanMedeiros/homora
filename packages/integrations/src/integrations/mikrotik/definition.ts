import type { CodeDefinition } from '../../integration-manifest.js';
import { urlField } from '../fields.js';

export const mikroTikDefinition: CodeDefinition = {
  kind: 'code',
  type: 'mikrotik',
  label: 'MikroTik',
  mark: 'MK',
  capabilities: ['network-summary'],
  fields: [
    urlField({
      httpsOnly: true,
      help: 'The HTTPS address of the router’s REST service, without a path. The name must appear in its certificate; attach that certificate or its CA below.',
      errorCode: 'https-url-required',
    }),
    {
      key: 'username',
      kind: 'text',
      label: 'Username',
      labelKey: 'connections.username',
      help: 'A dedicated user in a group with only the read, api and rest-api policies. Do not use the built-in read group.',
      required: true,
      maxLength: 64,
      identity: true,
      errorCode: 'invalid-credentials',
    },
    {
      key: 'secret',
      kind: 'secret',
      label: 'Password',
      labelKey: 'connections.password',
      required: true,
      maxLength: 256,
      errorCode: 'invalid-credentials',
    },
  ],
  widgetFields: [
    { id: 'version', label: 'mikrotik.version' },
    { id: 'uptime', label: 'mikrotik.uptime' },
    { id: 'interfacesUp', label: 'mikrotik.interfacesUp' },
    { id: 'interfaces', label: 'mikrotik.field.interfaces' },
  ],
  display: 'custom',
};
