import type { en } from './network.en';

export const ptBR: Record<keyof typeof en, string> = {
  'network.controllers': 'Resumo do controlador e do roteador',
  'network.controllers.hint':
    'O que uma conexão Omada ou OpenWrt informa. O Omada conta os clientes à parte dos equipamentos; o OpenWrt mostra as interfaces e os bytes contados em cada uma.',
  'network.controllers.empty':
    'Nenhuma conexão Omada ou OpenWrt. O restante da página funciona sem ela.',
  'network.speed.ping': 'ping {ping} ms',
  'network.speed.none': 'Nenhuma fonte de teste de velocidade conectada.',
  'network.speed': 'Último teste de velocidade',
  'network.speed.hint': 'Velocidade medida em um teste, não o tráfego da sua conexão agora.',
  'network.speed.empty': 'Nenhuma conexão com o Speedtest Tracker.',
  'network.speed.testedAt': 'Teste executado em {time}',
  'network.speed.testedAtUnknown': 'O horário do teste não foi informado.',
  'network.read': 'Lido em {time}',
  'network.sourceStale': 'Leitura antiga: a última tentativa falhou.',
  'network.sourceFailed': 'Esta conexão não respondeu.',
  'network.sourceInvalid': 'Esta conexão respondeu em um formato inesperado.',
  'network.alerts': 'Alertas não resolvidos',
  'network.alerts.window': 'nas últimas {hours} h',
  'network.alerts.unread': 'O controlador não os informou.',
  'network.connectionsFailed': 'Não foi possível listar as conexões.',
  'network.addConnection': 'Gerenciar integrações',
};
