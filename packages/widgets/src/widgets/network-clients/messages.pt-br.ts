import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'pageWidgets.widgetNetworkClients': 'Clientes da rede',
  'pageWidgets.widgetNetworkClientsDesc': 'Contagem de clientes com e sem fio de uma conexão Omada',
  'netClients.loading': 'Carregando clientes',
  'netClients.error': 'Não foi possível ler os clientes.',
  'netClients.preview': 'Escolha uma conexão Omada para ver a contagem de clientes.',
  'netClients.total': 'Clientes',
  'netClients.wireless': 'Sem fio',
  'netClients.wired': 'Com fio',
  'netClients.disabled': 'A coleta de histórico de clientes está desativada no controlador.',
  'netClients.unconfirmed': 'O controlador não confirmou que coleta o histórico de clientes.',
  'netClients.unreported': 'O controlador não informou a contagem de clientes deste site.',
  'netClients.failed': 'O controlador não respondeu sobre os clientes.',
  'netClients.stale': 'Leitura antiga. A conexão não está respondendo.',
  'widgetField.netClients.total': 'Total',
  'widgetField.netClients.wireless': 'Wi-Fi',
  'widgetField.netClients.wired': 'Cabo',
};
