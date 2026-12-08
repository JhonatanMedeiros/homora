import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'data.uptimeKuma':
    'Ativos: {up} · Indisponíveis: {down} · Pendentes: {pending} · Manutenção: {maintenance} · Desconhecidos: {unknown}',
  'connections.slug': 'Identificador da página pública',
};
