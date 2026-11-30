import { isOpenableUrl } from '@homora/device-contract';
import { Alert, Linking } from 'react-native';
import { t } from '../../i18n/i18n';

/** Opens a service in the browser of the phone. Only web addresses are ever handed to Android. */
export function openAddress(url: string) {
  if (!isOpenableUrl(url)) return;
  Linking.openURL(url).catch(() => Alert.alert(t('openFailed')));
}
