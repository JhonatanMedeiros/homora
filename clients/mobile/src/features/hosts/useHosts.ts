import { useState } from 'react';
import { fetchHosts } from '../../data/api';
import { useServer } from '../../data/ServerProvider';
import { useDeviceAnswer } from '../../data/useDeviceAnswer';

/** The hosts of the server, whether it can tell them, and pulling them again. */
export function useHosts() {
  const { status, refresh } = useServer();
  const [refreshing, setRefreshing] = useState(false);
  const supported = status?.features.includes('hosts') ?? false;
  const { value, failure, retry } = useDeviceAnswer('hosts', supported ? fetchHosts : null);

  async function pull() {
    setRefreshing(true);
    retry();
    await refresh();
    setRefreshing(false);
  }

  return { status, supported, value, failure, retry, refreshing, pull };
}
