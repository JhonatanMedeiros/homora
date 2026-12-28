import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'pageWidgets.widgetPublicIp': 'IP público',
  'pageWidgets.widgetPublicIpDesc':
    'Exiba o endereço IPv4 ou IPv6 público do servidor a partir de um provedor integrado',
  'publicIpWidget.provider': 'Provedor',
  'publicIpWidget.provider.ipify': 'ipify (api.ipify.org)',
  'publicIpWidget.provider.icanhazip': 'icanhazip (icanhazip.com)',
  'publicIpWidget.addressFamily': 'Família de endereços',
  'publicIpWidget.family.ipv4': 'IPv4',
  'publicIpWidget.family.ipv6': 'IPv6',
  'publicIpWidget.family.both': 'Ambos',
  'publicIpWidget.optIn': 'Permitir consultas externas',
  'publicIpWidget.optInHint':
    'O servidor do Homora enviará requisições HTTPS ao provedor selecionado para detectar o IP público.',
  'publicIpWidget.maskByDefault': 'Ocultar endereço IP por padrão',
  'publicIpWidget.maskByDefaultHint': 'Oculta o endereço até você clicar em Mostrar.',
  'publicIpWidget.optInPending':
    'A consulta externa está pausada até você confirmar a permissão nas configurações do widget.',
  'publicIpWidget.loading': 'Consultando endereço IP público',
  'publicIpWidget.policyBlocked': 'Bloqueado pela política de rede do servidor.',
  'publicIpWidget.error': 'Não foi possível carregar o endereço IP público.',
  'publicIpWidget.stale': 'Exibindo resultado em cache',
  'publicIpWidget.lastChecked': 'Verificado às {time}',
  'publicIpWidget.unavailable': 'Indisponível',
  'publicIpWidget.reveal': 'Mostrar endereço IP',
  'publicIpWidget.hide': 'Ocultar endereço IP',
  'publicIpWidget.copyIpv4': 'Copiar endereço IPv4',
  'publicIpWidget.copyIpv6': 'Copiar endereço IPv6',
  'publicIpWidget.copied': 'Copiado',
  'publicIpWidget.refresh': 'Atualizar IP público',
  'publicIpWidget.hiddenIpv4': 'Endereço IPv4 oculto',
  'publicIpWidget.hiddenIpv6': 'Endereço IPv6 oculto',
  'widgetField.publicIp.provider': 'Provedor',
  'widgetField.publicIp.lastChecked': 'Última consulta',
};
