export const en = {
  'openwrt.version': 'OpenWrt version',
  'openwrt.uptime': 'Router uptime',
  'openwrt.interfacesUp': 'Interfaces up',
  'openwrt.wirelessInterfaces': 'Wireless interfaces',
  'openwrt.receivedSent': 'received / sent since start',
  'openwrt.moreInterfaces': 'Other interfaces',
  'openwrt.notRead': 'Not read (refused or missing)',
  'openwrt.notRead.systemBoard': 'version',
  'openwrt.notRead.systemInfo': 'uptime',
  'openwrt.notRead.interfaces': 'interfaces',
  'openwrt.notRead.deviceStatus': 'interface counters',
  'openwrt.notRead.wireless': 'wireless interfaces',
  'openwrt.ports.swconfig':
    'This router uses a swconfig switch; the state of each port is not available.',
  'openwrt.ports.denied':
    'To see the ports, add "getBoardJSON" to the "luci-rpc" list in /usr/share/rpcd/acl.d/homora.json on the router, then run /etc/init.d/rpcd restart. The rest of the connection works without it.',
  'openwrt.ports.absent':
    'The router does not offer this reading. Check that rpcd-mod-luci is installed.',
  'integration.openwrt.url.help':
    'The HTTPS address of the router’s web server, without a path. The name must appear in its certificate; attach that certificate or its CA below.',
  'integration.openwrt.username.help':
    'A dedicated rpcd login limited to the read access list in the documentation. Do not use root.',
  'openwrt.field.interfaces': 'Traffic per interface',
} as const;
