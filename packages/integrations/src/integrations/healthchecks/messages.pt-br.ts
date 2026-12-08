import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'data.healthchecks':
    'Verificações: {checks} · Ativas: {up} · Atrasadas: {grace} · Falhas: {down} · Pausadas: {paused} · Novas: {new}',
  'connections.readOnlyApiKey': 'Chave de API somente leitura',
  'stat.late': 'Atrasadas',
  'stat.paused': 'Pausadas',
  'stat.new': 'Novas',
};
