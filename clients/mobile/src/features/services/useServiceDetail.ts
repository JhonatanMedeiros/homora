import type { DeviceRange } from '@homora/device-contract';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useServer } from '../../data/ServerProvider';
import { fetchServiceDetail } from '../../data/api';
import { useDeviceAnswer } from '../../data/useDeviceAnswer';
import { favoriteIds, toggleFavorite } from './cards';

/** What the page of one service reads and does: its card, its history, starring and pulling. */
export function useServiceDetail(id: number) {
  const { connection, status, failure, favorites, setFavorites, refresh } = useServer();
  const router = useRouter();
  const [range, setRange] = useState<DeviceRange>('24h');
  const [refreshing, setRefreshing] = useState(false);
  const service = status?.services.find((item) => item.id === id);
  const supported = status?.features.includes('service-detail') ?? false;
  const detail = useDeviceAnswer(
    `${id}:${range}`,
    supported && service ? (to) => fetchServiceDetail(to, id, range) : null,
  );
  const { retry } = detail;
  const favorite = favoriteIds(status?.services ?? [], favorites).has(id);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const toggle = () => setFavorites(toggleFavorite(status?.services ?? [], favorites, id));

  async function pull() {
    setRefreshing(true);
    retry();
    await refresh();
    setRefreshing(false);
  }

  return {
    connection,
    status,
    failure,
    service,
    supported,
    detail,
    range,
    setRange,
    favorite,
    toggle,
    back,
    refreshing,
    pull,
  };
}
