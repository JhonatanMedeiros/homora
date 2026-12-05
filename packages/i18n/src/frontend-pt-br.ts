import type { MessageKey } from './frontend-en.js';
import { ptBR as core } from './messages/core.js';
import { ptBR as apiErrors } from './messages/api-errors.js';

export const ptBR: Record<MessageKey, string> = { ...core, ...apiErrors };
