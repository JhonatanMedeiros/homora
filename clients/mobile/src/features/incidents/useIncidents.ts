import { useState } from 'react';
import { fetchIncidents } from '../../data/api';
import { useServer } from '../../data/ServerProvider';
import { useDeviceAnswer } from '../../data/useDeviceAnswer';

/** The incident timeline, whether the server has one, and pulling it again. */
export function useIncidents() {
  const { status, refresh } = useServer();
  const [refreshing, setRefreshing] = useState(false);
  const supported = status?.features.includes('incidents') ?? false;
  const { value, failure, retry } = useDeviceAnswer('incidents', supported ? fetchIncidents : null);

  async function pull() {
    setRefreshing(true);
    retry();
    await refresh();
    setRefreshing(false);
  }

  return { status, supported, value, failure, retry, refreshing, pull };
}
