import type { CodeDefinition } from '../../integration-manifest.js';
import { booleanField, urlField } from '../fields.js';

const credential = '[A-Za-z0-9+/]{16,128}={0,2}';

export const opnsenseDefinition: CodeDefinition = {
  kind: 'code',
  type: 'opnsense',
  label: 'OPNsense',
  mark: 'OP',
  capabilities: ['network-summary'],
  fields: [
    urlField({
      httpsOnly: true,
      help: 'The HTTPS address of the firewall, without a path. The name must appear in its certificate. Attach the CA that signed it below, or the certificate itself when it is self-signed.',
      errorCode: 'https-url-required',
    }),
    {
      key: 'tokenId',
      kind: 'token-id',
      label: 'API key',
      labelKey: 'integration.opnsense.tokenId.label',
      help: 'The key from System: Access: Users. It is sent as the user name of HTTP Basic. Give that user only the privileges in the documentation.',
      required: true,
      maxLength: 130,
      pattern: credential,
      identity: true,
      errorCode: 'invalid-token',
    },
    {
      key: 'secret',
      kind: 'secret',
      label: 'API secret',
      labelKey: 'integration.opnsense.secret.label',
      help: 'The secret shown once beside that key. It is sent as the password of HTTP Basic.',
      required: true,
      maxLength: 130,
      errorCode: 'invalid-token',
    },
    booleanField({
      key: 'readDhcpLeases',
      label: 'Read DHCP leases',
      labelKey: 'integration.opnsense.readDhcpLeases.label',
      help: 'Off by default. When this is on and individual collection is consented, Homora reads Kea DHCPv4 and DHCPv6 leases. A lease does not mean the device is present.',
      warning:
        'The OPNsense privileges Services: DHCP: Kea(v4) and Kea(v6) can also change DHCP, delete leases and control the service. Homora only reads leases, and only while this is on.',
      warningKey: 'integration.opnsense.readDhcpLeases.warning',
    }),
  ],
  widgetFields: [
    { id: 'version', label: 'opnsense.version' },
    { id: 'uptime', label: 'opnsense.uptime' },
    { id: 'states', label: 'opnsense.states' },
    { id: 'interfaces', label: 'opnsense.field.interfaces' },
  ],
  display: 'custom',
};
