import type { CodeDefinition } from '../../integration-manifest.js';
import { urlField } from '../fields.js';

export const openWrtDefinition: CodeDefinition = {
  kind: 'code',
  type: 'openwrt',
  label: 'OpenWrt',
  mark: 'OW',
  brandIcon: 'openwrt',
  capabilities: ['network-summary', 'router-ports'],
  fields: [
    urlField({
      httpsOnly: true,
      help: 'The HTTPS address of the router’s web server, without a path. The name must appear in its certificate; attach that certificate or its CA below.',
      errorCode: 'https-url-required',
    }),
    {
      key: 'username',
      kind: 'text',
      label: 'Username',
      labelKey: 'connections.username',
      help: 'A dedicated rpcd login limited to the read access list in the documentation. Do not use root.',
      required: true,
      maxLength: 64,
      pattern: '[A-Za-z0-9_.-]+',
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
    { id: 'version', label: 'openwrt.version' },
    { id: 'uptime', label: 'openwrt.uptime' },
    { id: 'interfacesUp', label: 'openwrt.interfacesUp' },
    { id: 'wirelessInterfaces', label: 'openwrt.wirelessInterfaces' },
    { id: 'interfaces', label: 'openwrt.field.interfaces' },
  ],
  display: 'custom',
};
