import type { en } from './network.en';

export const ptBR: Record<keyof typeof en, string> = {
  'network.controllers': 'Resumo do controlador',
  'network.controllers.hint':
    'Contagens informadas por uma conexão Omada. Clientes são contados à parte de pontos de acesso, switches e gateways.',
  'network.controllers.empty': 'Nenhuma conexão Omada. O restante da página funciona sem ela.',
  'network.wifiLimit': 'Clientes por ponto de acesso, sinal e banda não são coletados.',
  'network.speed': 'Último teste de velocidade',
  'network.speed.hint': 'Velocidade medida em um teste, não o tráfego da sua conexão agora.',
  'network.speed.empty': 'Nenhuma conexão com o Speedtest Tracker.',
  'network.speed.testedAt': 'Teste executado em {time}',
  'network.speed.testedAtUnknown': 'O horário do teste não foi informado.',
  'network.read': 'Lido em {time}',
  'network.sourceStale': 'Leitura antiga: a última tentativa falhou.',
  'network.sourceFailed': 'Esta conexão não respondeu.',
  'network.sourceInvalid': 'Esta conexão respondeu em um formato inesperado.',
  'network.connectionsFailed': 'Não foi possível listar as conexões.',
  'network.addConnection': 'Gerenciar integrações',
};
