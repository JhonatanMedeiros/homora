/** Interface traffic and top consumers, on the Network page. */
export const en = {
  'nettraffic.title': 'Traffic',
  'nettraffic.hint':
    'Average rates and totals from the byte counters of your router. It is not a speed test.',
  'nettraffic.loadError': 'Traffic sources could not be read.',
  'nettraffic.noSourceTitle': 'No source for this view',
  'nettraffic.noSource':
    'No connection here reports interface counters. An OpenWrt, MikroTik or OPNsense connection can. A UniFi connection can after its undocumented readings are turned on. Speed tests measure what your link can do, not what is using it now.',
  'nettraffic.addConnection': 'Manage integrations',
  'nettraffic.speedTests': 'Speed test history',
  'nettraffic.off':
    'Recording is off. Turn it on to see how much each interface receives and sends over time.',
  'nettraffic.stopped': 'Recording is off. What was recorded stays until it expires.',
  'nettraffic.unsupported': 'This connection can no longer be read for traffic.',
  'nettraffic.waiting': 'Waiting for the first reading.',
  'nettraffic.start': 'Start recording',
  'nettraffic.startNamed': 'Start recording: {name}',
  'nettraffic.startTitle': 'Record traffic from {name}?',
  'nettraffic.startHint':
    'Homora will read the byte counters of this connection’s interfaces about once a minute. It keeps totals per minute for 24 hours, per 5 minutes for 7 days and per hour for 90 days. No client is identified. You can stop and erase it at any time.',
  'nettraffic.stop': 'Stop recording',
  'nettraffic.stopNamed': 'Stop recording: {name}',
  'nettraffic.stopTitle': 'Stop recording traffic from {name}?',
  'nettraffic.stopHint': 'What was already recorded stays until it expires.',
  'nettraffic.alsoErase': 'Also erase the recorded traffic of this connection',
  'nettraffic.erase': 'Erase history',
  'nettraffic.eraseNamed': 'Erase traffic history: {name}',
  'nettraffic.eraseTitle': 'Erase the traffic recorded from {name}?',
  'nettraffic.eraseHint': 'It cannot be recovered.',
  'nettraffic.saveError': 'The traffic setting could not be saved.',
  'nettraffic.interfaceNamed': 'Interface of {name}',
  'nettraffic.periodNamed': 'Traffic period of {name}',
  'nettraffic.period.1h': '1 h',
  'nettraffic.period.24h': '24 h',
  'nettraffic.period.7d': '7 d',
  'nettraffic.period.30d': '30 d',
  'nettraffic.period.90d': '90 d',
  'nettraffic.wan':
    'On the internet (WAN) interface, received is what you download and sent is what you upload.',
  'nettraffic.truncated':
    'This source reported more than {limit} interfaces. Only the first {limit} are recorded (WAN interfaces first).',
  'nettraffic.historyError': 'The traffic history could not be read.',
  'nettraffic.stale': 'Old history: the last attempt to read it failed.',
  'nettraffic.nothing':
    'Nothing was measured in this period. The first rate needs two readings, about a minute apart.',
  'nettraffic.received': 'Received',
  'nettraffic.sent': 'Sent',
  'nettraffic.coverage': 'Part of the period measured',
  'nettraffic.table': 'Show the rates as a table',
  'nettraffic.time': 'Time',
  'nettraffic.notMeasured': 'Not measured',
  'nettraffic.skipped.device-changed':
    'The last reading added nothing: the interface changed device.',
  'nettraffic.skipped.restarted':
    'The last reading added nothing: the router or the interface restarted.',
  'nettraffic.skipped.uptime-mismatch':
    'The last reading added nothing: the router’s uptime does not match the time since the one before. It may be another router.',
  'nettraffic.skipped.reset': 'The last reading added nothing: the counter started over.',
  'nettraffic.skipped.unverifiable':
    'The last reading added nothing: the source did not say how long it has been up.',
  'nettraffic.skipped.gap':
    'The last reading added nothing: too long had passed since the one before.',
  'nettraffic.lastDown': 'Received, last measured minute',
  'nettraffic.lastUp': 'Sent, last measured minute',
  'nettraffic.at': 'at {time}',
  'nettraffic.noLast': 'Nothing measured in the last hour.',
  'nettraffic.lastFailed': 'The last hour could not be read.',
  'nettraffic.total': 'Received in the period',
  'nettraffic.totalSent': '{sent} sent',
  'nettraffic.noGaps': 'No stretch without a measurement.',
  'nettraffic.shortGaps': 'No {step} step is wholly without a measurement.',
  'nettraffic.gapCount': '{count} stretches without a measurement, {duration} in all.',
  'nettraffic.gapCount_one': '{count} stretch without a measurement, {duration} in all.',
  'nettraffic.chartTitle': 'Traffic over {period}',
  'nettraffic.chartLabel':
    'Average received and sent rate over time: up to {down} received and {up} sent, {count} intervals not measured.',
  'nettraffic.peak': 'Highest {step} average: {down} received, {up} sent.',
  'nettraffic.averages': 'Over the measured time, {down} received and {up} sent on average.',
  'nettraffic.step': 'Each bar is the average of {step}.',
  'nettraffic.recordingTitle': 'Recording',
  'nettraffic.on': 'Recording is on.',
  'netconsumers.title': 'Top consumers',
  'netconsumers.hint':
    'Clients that moved the most data, as counted by each access point or controller. It includes traffic inside your network, so it is not internet usage. Kept for 24 hours.',
  'netconsumers.period': 'Period of the top consumers',
  'netconsumers.loadError': 'Top consumers could not be read.',
  'netconsumers.noSource':
    'No connection here reports traffic per client. An Omada (6.2 or later), OpenWrt or MikroTik connection can. Interface traffic works without it.',
  'netconsumers.off':
    'Individual collection is off. Turn it on to see which clients moved the most data.',
  'netconsumers.waiting': 'Waiting for two readings of the same client.',
  'netconsumers.unreported':
    'This source has not reported per-client counters. Omada publishes them from version 6.2, OpenWrt for Wi-Fi clients, and MikroTik when a station reports bytes. UniFi does not publish bytes per client. No clients leaves this empty.',
  'netconsumers.list': 'Top consumers of {name}',
  'netconsumers.amounts': '{down} downloaded · {up} uploaded',
  'netconsumers.more': 'Showing the {shown} largest of {total} clients.',
} as const;
