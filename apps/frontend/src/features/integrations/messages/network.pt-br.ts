import type { en } from './network.en';

export const ptBR: Record<keyof typeof en, string> = {
  'network.controllers': 'Resumo do controlador e do roteador',
  'network.controllers.hint':
    'O que uma conexão Omada, OpenWrt, MikroTik, UniFi ou OPNsense informa. O Omada e o UniFi contam os clientes à parte dos equipamentos. O OpenWrt, o MikroTik e o OPNsense mostram as interfaces e os bytes contados em cada uma.',
  'network.controllers.empty':
    'Nenhuma conexão Omada, OpenWrt, MikroTik, UniFi ou OPNsense. O restante da página funciona sem ela.',
  'network.ports': 'Portas do roteador',
  'network.ports.note':
    'Portas declaradas pelo sistema, em ordem de nome. A lista não mostra onde elas ficam na caixa.',
  'network.ports.state.link': 'Com link',
  'network.ports.state.no-link': 'Sem link',
  'network.ports.state.disabled': 'Porta desativada; cabo desconhecido',
  'network.ports.state.unread': 'Sem leitura',
  'network.ports.speedUnknown': 'Velocidade não informada',
  'network.ports.none': 'O sistema não declara portas para listar.',
  'network.ports.swconfig': 'Este switch não informa o estado de cada porta.',
  'network.ports.denied': 'Esta conexão não tem permissão para ler as portas declaradas.',
  'network.ports.absent': 'As portas declaradas não estão disponíveis nesta conexão.',
  'network.ports.failed': 'Não foi possível ler as portas desta vez.',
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
