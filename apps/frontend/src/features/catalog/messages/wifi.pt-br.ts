import type { en } from './wifi.en';

export const ptBR: Record<keyof typeof en, string> = {
  'netwifi.title': 'Clientes por ponto de acesso',
  'netwifi.hint':
    'Lido de cada origem que você autorizar, cerca de uma vez por minuto. Um cliente ausente da última leitura não aparece, e nada é presumido sobre onde ele foi parar.',
  'netwifi.loadError': 'Não foi possível ler os clientes por ponto de acesso.',
  'netwifi.noSourceTitle': 'Nenhuma origem para esta visão',
  'netwifi.noSource':
    'Nenhuma conexão daqui informa clientes por ponto de acesso. Uma conexão Omada ou OpenWrt informa. O resumo acima e o restante de Rede funcionam sem ela.',
  'netwifi.addConnection': 'Gerenciar integrações',
  'netwifi.off':
    'A coleta individual está desligada. Ligue-a para ver os clientes por ponto de acesso, com banda e sinal.',
  'netwifi.manage': 'Ajustes da coleta',
  'netwifi.totals': '{connected} conectados, {wireless} no Wi-Fi, {wired} no cabo',
  'netwifi.totals_one': '{connected} conectado, {wireless} no Wi-Fi, {wired} no cabo',
  'netwifi.totalsAtLeast': 'Ao menos {connected} conectados, {wireless} no Wi-Fi, {wired} no cabo',
  'netwifi.totalsAtLeast_one':
    'Ao menos {connected} conectado, {wireless} no Wi-Fi, {wired} no cabo',
  'netwifi.wifiOnly':
    'Conectados no Wi-Fi: {wireless}. Esta origem não enxerga quais aparelhos com cabo estão conectados.',
  'netwifi.wifiOnlyAtLeast':
    'Conectados no Wi-Fi: ao menos {wireless}. Esta origem não enxerga quais aparelhos com cabo estão conectados.',
  'netwifi.noWifiData': 'Não foi possível ler o Wi-Fi desta origem, então nada é contado.',
  'netwifi.accessPoints': 'Pontos de acesso de {name}',
  'netwifi.noAccessPoints': 'A origem não informou nenhum ponto de acesso.',
  'netwifi.accessPointsUnread':
    'Não foi possível ler a lista de pontos de acesso, então não se sabe quais existem.',
  'netwifi.unattributed': 'Clientes Wi-Fi sem ponto de acesso informado: {count}',
  'netwifi.wifiClients': 'Clientes Wi-Fi',
  'netwifi.unknownBand': 'Banda não informada',
  'netwifi.atLeast': '≥ {count}',
  'netwifi.show': 'Clientes de {name} ({count})',
  'netwifi.state.connected': 'Conectado',
  'netwifi.state.disconnected': 'Desconectado',
  'netwifi.state.pending': 'Pendente',
  'netwifi.state.heartbeat-missed': 'Heartbeat perdido',
  'netwifi.state.isolated': 'Isolado',
  'netwifi.state.unknown': 'Estado desconhecido',
};
