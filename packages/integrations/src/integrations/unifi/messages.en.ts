export const en = {
  'unifi.siteId': 'Site ID',
  'unifi.apiKey': 'API key',
  'unifi.version': 'Application version',
  'unifi.clients': 'Connected clients',
  'unifi.devices': 'Devices online',
  'unifi.ap': 'Access points',
  'unifi.switch': 'Switches',
  'unifi.gateway': 'Gateways',
  'unifi.internalRead': 'Undocumented readings',
  'unifi.notReported': 'Signal, band, client bytes and interface counters',
  'unifi.notReportedValue': 'Not on this summary',
  'unifi.incomplete': 'incomplete',
  'integration.unifi.url.help':
    'The HTTPS address of the UniFi console, with no path. The name must appear in the certificate. For a private certificate, attach its CA. A self-signed certificate can be attached itself. Homora uses the local integration API, not the cloud connector.',
  'integration.unifi.siteId.help':
    'The UUID of the one site to show. Homora checks it against the site list. There is no site picker.',
  'integration.unifi.secret.help':
    'An API key for the local Network application. UniFi does not document a read-only key for this API, so the key may be allowed to change settings. Homora only sends GET.',
  'integration.unifi.internalRead.help':
    'Also reads signal, band and interface counters from paths Ubiquiti does not document. They can stop working after an update. Off, Homora uses only the official API.',
  'integration.unifi.internalRead.warning':
    'These readings are not documented by Ubiquiti and can stop working after an update. The API key may be allowed to change settings, although Homora only reads.',
  'integration.unifi.validationNote':
    'The official API does not report signal, band, client bytes or interface counters. Undocumented readings, off by default, can add signal, band and interface counters. Client bytes stay unknown.',
} as const;
