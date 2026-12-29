export const en = {
  'opnsense.version': 'OPNsense version',
  'opnsense.uptime': 'Firewall uptime',
  'opnsense.states': 'Firewall states in use / limit',
  'opnsense.receivedSent': 'received / sent since start',
  'opnsense.moreInterfaces': 'Other interfaces',
  'opnsense.interfacesTruncated': 'Interface limit',
  'opnsense.interfacesTruncatedValue': 'List cut at 64 interfaces',
  'opnsense.notRead': 'Not read (refused or missing)',
  'opnsense.notRead.version': 'version',
  'opnsense.notRead.uptime': 'uptime',
  'opnsense.notRead.states': 'states',
  'opnsense.notRead.interfaces': 'interfaces',
  'integration.opnsense.url.help':
    'The HTTPS address of the firewall, without a path. The name must appear in its certificate. Attach the CA that signed it below, or the certificate itself when it is self-signed.',
  'integration.opnsense.tokenId.label': 'API key',
  'integration.opnsense.tokenId.help':
    'The key from System: Access: Users. It is sent as the user name of HTTP Basic. Give that user only the privileges in the documentation.',
  'integration.opnsense.secret.label': 'API secret',
  'integration.opnsense.secret.help':
    'The secret shown once beside that key. It is sent as the password of HTTP Basic.',
  'integration.opnsense.readDhcpLeases.label': 'Read DHCP leases',
  'integration.opnsense.readDhcpLeases.help':
    'Off by default. When this is on and individual collection is consented, Homora reads Kea DHCPv4 and DHCPv6 leases. A lease does not mean the device is present.',
  'integration.opnsense.readDhcpLeases.warning':
    'The OPNsense privileges Services: DHCP: Kea(v4) and Kea(v6) can also change DHCP, delete leases and control the service. Homora only reads leases, and only while this is on.',
  'opnsense.field.interfaces': 'Traffic per interface',
} as const;
