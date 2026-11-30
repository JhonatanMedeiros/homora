import { layout, type NativeColors } from '@homora/design-tokens';
import Constants from 'expo-constants';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { wearSync } from '../../../modules/wear-sync';
import { useServer } from '../../data/ServerProvider';
import { THEMES, type ThemePreference } from '../../data/theme-preference';
import { t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/messages';
import { Button } from '../../ui/components';
import { useStyles, useTheme } from '../../ui/theme';
import { refreshWidgets } from '../widgets/background';

const THEME_LABELS: Record<ThemePreference, MessageKey> = {
  system: 'themeSystem',
  light: 'themeLight',
  dark: 'themeDark',
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        {title}
      </Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

export function SettingsScreen() {
  const { connection, disconnect } = useServer();
  const { preference, setPreference } = useTheme();
  const styles = useStyles(makeStyles);
  const [notice, setNotice] = useState('');

  function choose(theme: ThemePreference) {
    setPreference(theme);
    void refreshWidgets().catch((error: unknown) => console.warn(error));
  }

  async function sendToWatch() {
    if (!connection) return;
    try {
      await wearSync?.send(connection.url, connection.token);
      setNotice(t('sentToWatch'));
    } catch {
      setNotice(t('watchFailed'));
    }
  }

  const confirmDisconnect = () =>
    Alert.alert(t('disconnectTitle'), t('disconnectHint'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('disconnect'), style: 'destructive', onPress: () => void disconnect() },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        {t('settings')}
      </Text>
      <Section title={t('connection')}>
        <View accessible>
          <Text style={styles.muted}>{t('serverLabel')}</Text>
          <Text selectable style={styles.text}>
            {connection?.url}
          </Text>
        </View>
        <Button variant="outline" label={t('disconnect')} onPress={confirmDisconnect} />
      </Section>
      {wearSync ? (
        <Section title={t('watch')}>
          <Text style={styles.muted}>{t('watchHint')}</Text>
          <Button variant="outline" label={t('sendToWatch')} onPress={() => void sendToWatch()} />
          {notice ? (
            <Text accessibilityLiveRegion="polite" style={styles.text}>
              {notice}
            </Text>
          ) : null}
        </Section>
      ) : null}
      <Section title={t('appearance')}>
        <View
          accessibilityLabel={t('appearance')}
          accessibilityRole="radiogroup"
          style={styles.choices}
        >
          {THEMES.map((theme) => {
            const chosen = theme === preference;
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: chosen }}
                key={theme}
                onPress={() => choose(theme)}
                style={[styles.choice, chosen && styles.chosen]}
              >
                <Text style={[styles.choiceLabel, chosen && styles.chosenLabel]}>
                  {t(THEME_LABELS[theme])}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Section>
      <Section title={t('about')}>
        <Text style={styles.text}>
          {t('version', { version: Constants.expoConfig?.version ?? '–' })}
        </Text>
      </Section>
    </ScrollView>
  );
}

const makeStyles = (colors: NativeColors) =>
  StyleSheet.create({
    screen: { padding: layout.spacing.lg, gap: layout.spacing.lg },
    title: { color: colors.ink, fontSize: layout.type.title, fontWeight: '600' },
    section: { gap: layout.spacing.sm },
    heading: { color: colors.muted, fontSize: layout.type.body, fontWeight: '500' },
    card: {
      gap: layout.spacing.md,
      padding: layout.spacing.lg,
      borderRadius: layout.radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    text: { color: colors.ink, fontSize: layout.type.body },
    muted: { color: colors.muted, fontSize: layout.type.body },
    choices: { flexDirection: 'row', gap: layout.spacing.sm },
    choice: {
      flex: 1,
      minHeight: layout.control.touch,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: layout.radius.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    // The border and the weight change too, so the choice does not depend on color.
    chosen: { borderWidth: 2, borderColor: colors.ink },
    choiceLabel: { color: colors.muted, fontSize: layout.type.body },
    chosenLabel: { color: colors.ink, fontWeight: '700' },
  });
