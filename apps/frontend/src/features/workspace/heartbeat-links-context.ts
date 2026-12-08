import { createContext } from 'react';
import { heartbeatRoutes, type ResponseOf } from '@homora/contracts';

export type HeartbeatLink = ResponseOf<typeof heartbeatRoutes.links>[number];
export const HeartbeatLinksContext = createContext<readonly HeartbeatLink[]>([]);
