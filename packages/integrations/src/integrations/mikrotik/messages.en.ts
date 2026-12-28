export const en = {
  'mikrotik.version': 'RouterOS version',
  'mikrotik.uptime': 'Router uptime',
  'mikrotik.interfacesUp': 'Interfaces up',
  'mikrotik.receivedSent': 'received / sent since start',
  'mikrotik.moreInterfaces': 'Other interfaces',
  'mikrotik.notRead': 'Not read',
  'mikrotik.notRead.systemResource': 'system resource',
  'mikrotik.notRead.interface': 'interfaces',
  'integration.mikrotik.url.help':
    'The HTTPS address of the router’s REST service, without a path. The name must appear in its certificate; attach that certificate or its CA below.',
  'integration.mikrotik.username.help':
    'A dedicated user in a group with only the read, api and rest-api policies. Do not use the built-in read group.',
  'mikrotik.field.interfaces': 'Traffic per interface',
} as const;
