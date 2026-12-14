import { createContext } from 'react';
import type { Service } from '@homora/shared';

/** Services already loaded for the signed-in shell. Tools must not request them again. */
export const ToolServicesContext = createContext<readonly Service[]>([]);
