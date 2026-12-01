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
    const id = serviceId(String(response.notification.request.content.data?.serviceId));
    router.push(id === null ? '/incidents' : `/service/${id}`);
    Notifications.clearLastNotificationResponse();
  }, [connected, response, router]);
}
