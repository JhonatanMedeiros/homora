import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { serviceId } from '../services/detail-view';

/**
 * Opens what a touched notification is about, also when the touch started the app. A notification
 * carries only the id of a service.
 */
export function useNotificationLink(connected: boolean) {
  const response = Notifications.useLastNotificationResponse();
  const router = useRouter();

  useEffect(() => {
    if (!connected || !response) return;
    const { serviceId: target, pairing } = response.notification.request.content.data ?? {};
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
