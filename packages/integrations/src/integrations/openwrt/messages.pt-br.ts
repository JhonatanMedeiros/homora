import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'openwrt.version': 'Versão do OpenWrt',
  'openwrt.uptime': 'Roteador ligado há',
  'openwrt.interfacesUp': 'Interfaces ativas',
  'openwrt.wirelessInterfaces': 'Interfaces sem fio',
  'openwrt.receivedSent': 'recebido / enviado desde o início',
  'openwrt.moreInterfaces': 'Outras interfaces',
  'openwrt.notRead': 'Não lido (recusado ou ausente)',
  'openwrt.notRead.systemBoard': 'versão',
  'openwrt.notRead.systemInfo': 'tempo ligado',
  'openwrt.notRead.interfaces': 'interfaces',
  'openwrt.notRead.deviceStatus': 'contadores de interface',
  'openwrt.notRead.wireless': 'interfaces sem fio',
  'openwrt.ports.swconfig':
    'Este roteador usa um switch swconfig; o estado por porta não está disponível.',
  'openwrt.ports.denied':
    'Para ver as portas, acrescente "getBoardJSON" à lista "luci-rpc" em /usr/share/rpcd/acl.d/homora.json no roteador e rode /etc/init.d/rpcd restart. O restante da conexão funciona sem isso.',
  'openwrt.ports.absent':
    'O roteador não oferece essa leitura. Confira se o rpcd-mod-luci está instalado.',
  'integration.openwrt.url.help':
    'O endereço HTTPS do servidor web do roteador, sem caminho. O nome precisa constar no certificado; anexe abaixo esse certificado ou a CA dele.',
  'integration.openwrt.username.help':
    'Um login rpcd dedicado, limitado à lista de leitura da documentação. Não use root.',
  'openwrt.field.interfaces': 'Tráfego por interface',
};
