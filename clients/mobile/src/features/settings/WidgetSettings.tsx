import { layout, type MobileColors } from '@homora/design-tokens';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { homeScreen } from '../../../modules/home-screen';
import { useServer } from '../../data/ServerProvider';
import { t } from '../../i18n/i18n';
import { Button } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import {
  isConfigurable,
  KIND_LABELS,
  readPlaced,
  selectionText,
  type PlacedWidget,
} from '../widgets/placed';
import { SettingsSection } from './SettingsSection';

function placedWidgets(): PlacedWidget[] {
  try {
    return readPlaced(homeScreen?.placedWidgets() ?? '[]');
  } catch (error) {
    console.warn(error);
    return [];
  }
}

/** The widgets on the home screen, each with its own choice. */
export function WidgetSettings() {
  const { status } = useServer();
  const styles = useStyles(makeStyles);
  const [widgets, setWidgets] = useState(placedWidgets);

  // Choosing happens on a screen of its own, and widgets are placed outside the app.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setWidgets(placedWidgets());
    });
    return () => subscription.remove();
  }, []);

  return (
    <SettingsSection title={t('widgets')}>
      <Text style={styles.muted}>{t('widgetsHint')}</Text>
      {widgets.length === 0 ? <Text style={styles.muted}>{t('widgetsNone')}</Text> : null}
      {widgets.map((widget, index) => {
        const name = `${index + 1}. ${t(KIND_LABELS[widget.kind])}`;
        return (
          <View key={widget.id} style={styles.widget}>
            <View style={styles.words}>
              <Text style={styles.text}>{name}</Text>
              <Text style={styles.muted}>{selectionText(widget, status, t)}</Text>
            </View>
            {isConfigurable(widget.kind) ? (
              <Button
                variant="outline"
                label={t('configure')}
                accessibilityLabel={t('configureNamed', { name })}
                onPress={() => homeScreen?.configure(widget.id)}
              />
            ) : null}
          </View>
        );
      })}
    </SettingsSection>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    widget: { flexDirection: 'row', alignItems: 'center', gap: layout.spacing.md },
    words: { flex: 1, gap: 2 },
    text: { color: colors.ink, fontSize: layout.type.body, fontFamily: layout.font.nativeSansBold },
    muted: { color: colors.muted, fontSize: 13, fontFamily: layout.font.nativeSansMedium },
  });
