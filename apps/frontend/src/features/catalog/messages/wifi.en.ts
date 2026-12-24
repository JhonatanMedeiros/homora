/** Wi-Fi per access point, on the Network page. */
export const en = {
  'netwifi.title': 'Clients per access point',
  'netwifi.hint':
    'Read from each source you allow, about once a minute. A client missing from the latest reading is not shown, and nothing is assumed about where it went.',
  'netwifi.loadError': 'Clients per access point could not be read.',
  'netwifi.noSourceTitle': 'No source for this view',
  'netwifi.noSource':
    'No connection here reports clients per access point. An Omada or OpenWrt connection can. The summary above and the rest of Network work without one.',
  'netwifi.addConnection': 'Manage integrations',
  'netwifi.off':
    'Individual collection is off. Turn it on to see clients per access point, with their band and signal.',
  'netwifi.manage': 'Collection settings',
  'netwifi.totals': '{connected} connected, {wireless} on Wi-Fi, {wired} wired',
  'netwifi.totals_one': '{connected} connected, {wireless} on Wi-Fi, {wired} wired',
  'netwifi.totalsAtLeast': 'At least {connected} connected, {wireless} on Wi-Fi, {wired} wired',
  'netwifi.totalsAtLeast_one': 'At least {connected} connected, {wireless} on Wi-Fi, {wired} wired',
  'netwifi.wifiOnly':
    '{wireless} connected on Wi-Fi. This source does not see which wired devices are connected.',
  'netwifi.wifiOnlyAtLeast':
    'At least {wireless} connected on Wi-Fi. This source does not see which wired devices are connected.',
  'netwifi.noWifiData': 'Wi-Fi could not be read from this source, so nothing is counted.',
  'netwifi.accessPoints': 'Access points of {name}',
  'netwifi.noAccessPoints': 'The source reported no access point.',
  'netwifi.accessPointsUnread':
    'The access point list could not be read, so it is not known which ones there are.',
  'netwifi.unattributed': 'Wi-Fi clients with no access point reported: {count}',
  'netwifi.wifiClients': 'Wi-Fi clients',
  'netwifi.unknownBand': 'Band not reported',
  'netwifi.atLeast': '≥ {count}',
  'netwifi.show': 'Clients of {name} ({count})',
  'netwifi.state.connected': 'Connected',
  'netwifi.state.disconnected': 'Disconnected',
  'netwifi.state.pending': 'Pending',
  'netwifi.state.heartbeat-missed': 'Heartbeat missed',
  'netwifi.state.isolated': 'Isolated',
  'netwifi.state.unknown': 'State unknown',
} as const;
