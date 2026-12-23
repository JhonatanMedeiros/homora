import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { serviceId } from '../services/detail-view';

/**
 * Opens what a touched notification is about, also when the touch started the app. A notification
 * carries only an opaque service or proposal id and, when present, the pairing it belongs to.
 */
export function useNotificationLink(connected: boolean) {
  const response = Notifications.useLastNotificationResponse();
  const router = useRouter();

  useEffect(() => {
    if (!connected || !response) return;
    const {
      serviceId: target,
      pairing,
      route,
      proposalId,
    } = response.notification.request.content.data ?? {};
    if (route === 'proposal') {
      if (
        typeof proposalId === 'string' &&
        /^[a-f0-9]{32}$/.test(proposalId) &&
        typeof pairing === 'string' &&
        /^[A-Za-z0-9._-]{1,100}$/.test(pairing)
      )
        router.push({ pathname: '/proposal/[id]', params: { id: proposalId, pairing } });
      Notifications.clearLastNotificationResponse();
      return;
    }
    const id = serviceId(String(target));
    if (id === null) router.push('/incidents');
    else
      router.push({
        pathname: '/service/[id]',
        params: typeof pairing === 'string' ? { id, pairing } : { id },
      });
    Notifications.clearLastNotificationResponse();
  }, [connected, response, router]);
}
