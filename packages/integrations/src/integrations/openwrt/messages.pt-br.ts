import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'openwrt.version': 'Versão do OpenWrt',
  'openwrt.uptime': 'Roteador ligado há',
  'openwrt.interfacesUp': 'Interfaces ativas',
  'openwrt.wirelessInterfaces': 'Interfaces sem fio',
  'openwrt.receivedSent': 'recebido / enviado desde o início',
  'openwrt.moreInterfaces': 'Outras interfaces',
  'openwrt.notRead': 'Não lido (recusado ou ausente)',
  'integration.openwrt.url.help':
    'O endereço HTTPS do servidor web do roteador, sem caminho. O nome precisa constar no certificado; anexe abaixo esse certificado ou a CA dele.',
  'integration.openwrt.username.help':
    'Um login rpcd dedicado, limitado à lista de leitura da documentação. Não use root.',
};
