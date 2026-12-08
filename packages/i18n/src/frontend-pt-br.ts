import type { MessageKey } from './frontend-en.js';
import { ptBR as core } from './messages/core.pt-br.js';
import { ptBR as apiErrors } from './messages/api-errors.pt-br.js';

export const ptBR: Record<MessageKey, string> = { ...core, ...apiErrors };
