import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'mikrotik.version': 'Versão do RouterOS',
  'mikrotik.uptime': 'Roteador ligado há',
  'mikrotik.interfacesUp': 'Interfaces ativas',
  'mikrotik.receivedSent': 'recebido / enviado desde o início',
  'mikrotik.moreInterfaces': 'Outras interfaces',
  'mikrotik.notRead': 'Não lido',
  'mikrotik.notRead.systemResource': 'recursos do sistema',
  'mikrotik.notRead.interface': 'interfaces',
  'integration.mikrotik.url.help':
    'O endereço HTTPS do serviço REST do roteador, sem caminho. O nome precisa constar no certificado; anexe abaixo esse certificado ou a CA dele.',
  'integration.mikrotik.username.help':
    'Um usuário dedicado, num grupo só com as políticas read, api e rest-api. Não use o grupo read embutido.',
  'mikrotik.field.interfaces': 'Tráfego por interface',
};
