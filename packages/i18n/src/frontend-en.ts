import { en as core } from './messages/core.en.js';
import { en as apiErrors } from './messages/api-errors.en.js';

/**
 * The text every screen shares: common words and API errors. Each feature domain of the web keeps
 * its own catalog beside its screens.
 */
export const en = { ...core, ...apiErrors } as const;
export type MessageKey = keyof typeof en;
