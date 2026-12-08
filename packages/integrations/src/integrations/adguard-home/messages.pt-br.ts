import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'data.adguard': 'Serviço: {service} · Proteção: {protection} · Versão: {version}',
  'data.running': 'ativo',
  'data.stopped': 'parado',
  'data.enabled': 'ativa',
  'data.disabled': 'desativada',
};
