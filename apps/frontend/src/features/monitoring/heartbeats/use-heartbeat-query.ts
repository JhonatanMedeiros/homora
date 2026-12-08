import { heartbeatRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';

export const useHeartbeatQuery = () =>
  useApiQuery(heartbeatRoutes.list, undefined, { refetchInterval: 30_000 });
