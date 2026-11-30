import type { FetchFailure } from '../data/api.ts';

const en = {
  appName: 'Homora',
  services: 'Services',
  settings: 'Settings',
  connection: 'Connection',
  watch: 'Watch',
  watchHint: 'The watch receives the address and the token of this phone.',
  about: 'About',
  version: 'Version {version}',
  connectTitle: 'Connect to your server',
  connectHint: 'Create a device token in Homora, under Settings › Devices.',
  serverLabel: 'Server address',
  tokenLabel: 'Device token',
  connect: 'Connect',
  scanQr: 'Scan QR code',
  invalidQr: 'This is not a Homora connection code. Create a token and scan its code.',
  scannerFailed:
    'Could not open the scanner. Wait a moment and try again, or type the address and token.',
  invalidServer: 'Use an HTTPS address, without user, query or fragment.',
  invalidToken: 'Paste the whole token. It starts with hmd_.',
  refresh: 'Refresh',
  disconnect: 'Disconnect',
  disconnectTitle: 'Disconnect this phone?',
  disconnectHint: 'The address and token are erased from the phone and the watch.',
  cancel: 'Cancel',
  sendToWatch: 'Send to watch',
  sentToWatch: 'Connection sent. Open Homora on the watch.',
  watchFailed: 'Could not send to the watch. Check that it is paired and has Homora installed.',
  online: 'online',
  offline: 'offline',
  unknown: 'unknown',
  maintenance: 'maintenance',
  allOnline: 'All services online',
  oneOffline: '1 service offline',
  manyOffline: '{count} services offline',
  someUnknown: 'Some services have no status',
  noServices: 'No services yet',
  attention: 'Needs attention',
  healthy: 'Online',
  downSince: 'offline since {time}',
  updated: 'Updated {time}',
  stale: 'Showing the last answer, from {time}.',
  loading: 'Loading',
  more: '+ {count} more',
  openApp: 'Open Homora to connect',
  failureUnauthorized: 'The server refused this token. It may have been revoked.',
  failureUnreachable: 'Could not reach the server.',
  failureInvalid: 'The server answered something unexpected. Check the address.',
  failureRate: 'Too many requests. Try again in a minute.',
};

export type MessageKey = keyof typeof en;

const ptBR: Record<MessageKey, string> = {
  appName: 'Homora',
  services: 'Serviços',
  settings: 'Ajustes',
  connection: 'Conexão',
  watch: 'Relógio',
  watchHint: 'O relógio recebe o endereço e o token deste celular.',
  about: 'Sobre',
  version: 'Versão {version}',
  connectTitle: 'Conecte ao seu servidor',
  connectHint: 'Crie um token de dispositivo no Homora, em Configurações › Dispositivos.',
  serverLabel: 'Endereço do servidor',
  tokenLabel: 'Token do dispositivo',
  connect: 'Conectar',
  scanQr: 'Ler QR code',
  invalidQr: 'Este não é um código de conexão do Homora. Crie um token e leia o código dele.',
  scannerFailed:
    'Não foi possível abrir o leitor. Aguarde um instante e tente de novo, ou digite o endereço e o token.',
  invalidServer: 'Use um endereço HTTPS, sem usuário, consulta ou fragmento.',
  invalidToken: 'Cole o token inteiro. Ele começa com hmd_.',
  refresh: 'Atualizar',
  disconnect: 'Desconectar',
  disconnectTitle: 'Desconectar este celular?',
  disconnectHint: 'O endereço e o token são apagados do celular e do relógio.',
  cancel: 'Cancelar',
  sendToWatch: 'Enviar ao relógio',
  sentToWatch: 'Conexão enviada. Abra o Homora no relógio.',
  watchFailed:
    'Não foi possível enviar ao relógio. Confira se ele está pareado e tem o Homora instalado.',
  online: 'no ar',
  offline: 'fora do ar',
  unknown: 'desconhecido',
  maintenance: 'manutenção',
  allOnline: 'Todos os serviços no ar',
  oneOffline: '1 serviço fora do ar',
  manyOffline: '{count} serviços fora do ar',
  someUnknown: 'Há serviços sem status',
  noServices: 'Nenhum serviço ainda',
  attention: 'Precisa de atenção',
  healthy: 'No ar',
  downSince: 'fora do ar desde {time}',
  updated: 'Atualizado {time}',
  stale: 'Mostrando a última resposta, de {time}.',
  loading: 'Carregando',
  more: '+ {count} outros',
  openApp: 'Abra o Homora para conectar',
  failureUnauthorized: 'O servidor recusou este token. Ele pode ter sido revogado.',
  failureUnreachable: 'Não foi possível acessar o servidor.',
  failureInvalid: 'O servidor respondeu algo inesperado. Confira o endereço.',
  failureRate: 'Muitas solicitações. Tente de novo em um minuto.',
};

export const catalogs = { en, 'pt-BR': ptBR };

export function translator(locale: string) {
  const catalog = locale.toLowerCase().startsWith('pt') ? ptBR : en;
  return (key: MessageKey, params: Record<string, string | number> = {}) =>
    catalog[key].replaceAll(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match));
}

export type Translate = ReturnType<typeof translator>;

export const failureKey: Record<FetchFailure, MessageKey> = {
  unauthorized: 'failureUnauthorized',
  unreachable: 'failureUnreachable',
  'invalid-answer': 'failureInvalid',
  'rate-limited': 'failureRate',
};
