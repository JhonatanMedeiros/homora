import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'data.homeAssistant': 'Entidade: {entity} · Estado: {state}',
  'connections.entity': 'Entidade',
  'connections.entityPlaceholder': 'sensor.temperatura',
};
