import { Platform } from 'react-native';
import type { FetchResult } from '../../data/api';
import { loadFavorites } from '../../data/favorites';
import { loadPreferences } from '../../data/preferences';
import { formatTime, t } from '../../i18n/i18n';
import { failureKey } from '../../i18n/messages';
import { favoriteIds } from '../services/cards';
import { widgetMessage, widgetProps, type WidgetProps } from './props';
import { compactWidget, servicesWidget, summaryWidget } from './widgets';

function draw(props: WidgetProps) {
  if (Platform.OS !== 'android') return;
  try {
    servicesWidget.updateSnapshot(props);
    summaryWidget.updateSnapshot(props);
    compactWidget.updateSnapshot(props);
  } catch (error) {
    // The app keeps working when a widget cannot be drawn.
    console.warn('Could not update the widgets', error);
  }
}

export function showOnWidgets(result: FetchResult, serverUrl: string) {
  const { theme, widgets } = loadPreferences();
  if (!result.ok)
    return draw(
      widgetMessage(t(failureKey[result.failure]), formatTime(new Date().toISOString()), t, theme),
    );
  const favorites = favoriteIds(result.status.services, loadFavorites(serverUrl));
  draw(widgetProps(result.status, t, formatTime, { theme, scope: widgets, favorites }));
}

export const clearWidgets = () => draw(widgetMessage(t('openApp'), '', t, loadPreferences().theme));
