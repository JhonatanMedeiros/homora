/** The controller and speed test sections of the Network page. */
export const en = {
  'network.controllers': 'Controller summary',
  'network.controllers.hint':
    'Counts reported by an Omada connection. Clients are counted apart from access points, switches and gateways.',
  'network.controllers.empty': 'No Omada connection. The rest of this page works without one.',
  'network.wifiLimit': 'Per access point clients, signal and band are not collected.',
  'network.speed': 'Last speed test',
  'network.speed.hint': 'Speed measured by a test, not the traffic on your connection now.',
  'network.speed.empty': 'No Speedtest Tracker connection.',
  'network.speed.testedAt': 'Test run {time}',
  'network.speed.testedAtUnknown': 'The time of the test was not reported.',
  'network.read': 'Read {time}',
  'network.sourceStale': 'Old reading: the last attempt failed.',
  'network.sourceFailed': 'This connection did not answer.',
  'network.sourceInvalid': 'This connection answered in an unexpected format.',
  'network.connectionsFailed': 'Connections could not be listed.',
  'network.addConnection': 'Manage integrations',
} as const;
