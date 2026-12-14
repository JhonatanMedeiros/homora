/** CIDR calculator copy. English defines the keys. */
export const en = {
  'tools.cidr.title': 'CIDR calculator',
  'tools.cidr.description': 'Find the network, range and size of an IPv4 or IPv6 prefix.',
  'tools.cidr.keywords': 'cidr subnet mask prefix ipv4 ipv6 network broadcast range endereço',
  'tools.cidr.input': 'Network',
  'tools.cidr.member': 'Address to check',
  'tools.cidr.memberHint': 'Optional. Checks whether this address is inside the network.',
  'tools.cidr.example':
    '192.0.2.64/26 contains 64 addresses, from 192.0.2.64 through 192.0.2.127. 192.0.2.127 is inside and 192.0.2.128 is outside.',
  'tools.cidr.limits':
    'Input is limited to 200 characters. The address count is an exact integer. The range is never listed address by address, and no host is contacted.',
  'tools.cidr.network': 'Network',
  'tools.cidr.prefix': 'Prefix length',
  'tools.cidr.first': 'First address',
  'tools.cidr.last': 'Last address',
  'tools.cidr.count': 'Address count',
  'tools.cidr.netmask': 'Netmask',
  'tools.cidr.broadcast': 'Broadcast',
  'tools.cidr.noBroadcast': 'This prefix has no broadcast address.',
  'tools.cidr.ipv6Last': 'The last address is the top of the range. IPv6 has no broadcast address.',
  'tools.cidr.inside': '{address} is inside this network.',
  'tools.cidr.outside': '{address} is outside this network.',
  'tools.cidr.error.empty': 'Enter a network, such as 192.0.2.64/26.',
  'tools.cidr.error.tooLong': 'That input is longer than 200 characters.',
  'tools.cidr.error.malformed':
    'This is not an IPv4 or IPv6 network. Use an address, a slash and a prefix length.',
  'tools.cidr.error.prefix': 'That prefix length is outside the range for this address family.',
  'tools.cidr.error.family': 'That address belongs to a different IP family from the network.',
  'tools.cidr.error.member': 'That address is not valid.',
} as const;
