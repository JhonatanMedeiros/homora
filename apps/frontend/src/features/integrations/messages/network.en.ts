/** The controller and speed test sections of the Network page. */
export const en = {
  'network.controllers': 'Controller and router summary',
  'network.controllers.hint':
    'What an Omada or OpenWrt connection reports. Omada counts clients apart from its equipment; OpenWrt shows interfaces and the bytes counted on each.',
  'network.controllers.empty':
    'No Omada or OpenWrt connection. The rest of this page works without one.',
  'network.speed.ping': 'ping {ping} ms',
  'network.speed.none': 'No speed-test source connected.',
  'network.speed': 'Last speed test',
  'network.speed.hint': 'Speed measured by a test, not the traffic on your connection now.',
  'network.speed.empty': 'No Speedtest Tracker connection.',
  'network.speed.testedAt': 'Test run {time}',
  'network.speed.testedAtUnknown': 'The time of the test was not reported.',
  'network.read': 'Read {time}',
  'network.sourceStale': 'Old reading: the last attempt failed.',
  'network.sourceFailed': 'This connection did not answer.',
  'network.sourceInvalid': 'This connection answered in an unexpected format.',
  'network.alerts': 'Unresolved alerts',
  'network.alerts.window': 'in the last {hours} h',
  'network.alerts.unread': 'The controller did not give them.',
  'network.connectionsFailed': 'Connections could not be listed.',
  'network.addConnection': 'Manage integrations',
} as const;
