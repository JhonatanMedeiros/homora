import { useState } from 'react';
import { fetchIncidents } from '../../data/api';
import { useServer } from '../../data/ServerProvider';
import { history } from '../../data/offline-history';
import { useDeviceAnswer, type Offline } from '../../data/useDeviceAnswer';
import type { DeviceIncidents } from '@homora/device-contract';

const offline: Offline<DeviceIncidents> = {
  load: (pairing) => history.load(pairing).incidents,
  save: (pairing, value) => {
    if (value) history.saveIncidents(pairing, value);
  },
};

/** The incident timeline, whether the server has one, and pulling it again. */
export function useIncidents() {
  const { status, failure: unread, refresh } = useServer();
  const [refreshing, setRefreshing] = useState(false);
  const supported = status?.features.includes('incidents') ?? false;
  const { value, savedAt, failure, retry } = useDeviceAnswer(
    'incidents',
    supported ? fetchIncidents : null,
    offline,
  );

  async function pull() {
    setRefreshing(true);
    retry();
    await refresh();
    setRefreshing(false);
  }

  // Without a status nothing was asked, and it is the status that says why.
  const why = failure ?? (status ? null : unread);
  return { status, supported, value, savedAt, failure: why, retry, refreshing, pull };
}
