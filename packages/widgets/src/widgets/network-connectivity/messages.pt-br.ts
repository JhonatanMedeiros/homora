import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'pageWidgets.widgetNetworkConnectivity': 'Referências de conectividade',
  'pageWidgets.widgetNetworkConnectivityDesc':
    'Sondas que você marcou como referências locais e externas',
  'netConnectivity.loading': 'Carregando referências de conectividade',
  'netConnectivity.error': 'Não foi possível carregar as referências de conectividade.',
  'netConnectivity.empty':
    'Nenhuma referência marcada. Marque uma sonda como referência de conectividade para vê-la aqui.',
  'netConnectivity.public': 'Externa',
  'netConnectivity.private': 'Local',
  'netConnectivity.ok': 'Respondendo',
  'netConnectivity.degraded': 'Lenta',
  'netConnectivity.down': 'Sem resposta',
  'netConnectivity.maintenance': 'Manutenção',
  'netConnectivity.blocked': 'Bloqueada',
  'netConnectivity.unknown': 'Desconhecido',
  'netConnectivity.stale': 'Leitura antiga',
  'netConnectivity.latency': '{latency} ms',
  'netConnectivity.checked': 'Verificada em {time}',
  'netConnectivity.never': 'Ainda não verificada',
  'netConnectivity.hint': 'Uma referência sem resposta não prova que a operadora caiu.',
  'netConnectivity.more': 'Exibindo {shown} de {total}',
  'widgetField.netConnectivity.kind': 'Tipo',
  'widgetField.netConnectivity.latency': 'Latência',
  'widgetField.netConnectivity.checked': 'Horário da verificação',
};
