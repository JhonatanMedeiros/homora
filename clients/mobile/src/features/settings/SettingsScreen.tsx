import { layout, type NativeColors } from '@homora/design-tokens';
import Constants from 'expo-constants';
import { useState, type ReactNode } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { wearSync } from '../../../modules/wear-sync';
import { useServer } from '../../data/ServerProvider';
import { loadPreferences, savePreferences } from '../../data/preferences';
import { THEMES, type ThemePreference, type WidgetScope } from '../../data/preference-values';
import { t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/messages';
import { Button, Choices } from '../../ui/components';
import { useStyles, useTheme } from '../../ui/theme';
import { NotificationSettings } from '../notifications/NotificationSettings';
import { refreshWidgets } from '../widgets/background';

const THEME_LABELS: Record<ThemePreference, MessageKey> = {
  system: 'themeSystem',
  light: 'themeLight',
  dark: 'themeDark',
};

const scopeValue = (scope: WidgetScope) =>
  scope.kind === 'group' ? `group:${scope.id}` : scope.kind;

const scopeOf = (value: string): WidgetScope => {
  if (value.startsWith('group:')) return { kind: 'group', id: Number(value.slice(6)) };
  return { kind: value === 'favorites' ? 'favorites' : 'all' };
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
  const { connection, status, disconnect } = useServer();
  const { preference, setPreference } = useTheme();
  const styles = useStyles(makeStyles);
  const [notice, setNotice] = useState('');
  const [scope, setScope] = useState(() => loadPreferences().widgets);
  const groups = status?.groups ?? [];

  function choose(theme: ThemePreference) {
    setPreference(theme);
    void refreshWidgets().catch((error: unknown) => console.warn(error));
  }

  function chooseWidgets(value: string) {
    const scope = scopeOf(value);
    savePreferences({ widgets: scope });
    setScope(scope);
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
        <Choices
          label={t('appearance')}
          options={THEMES.map((theme) => ({ value: theme, label: t(THEME_LABELS[theme]) }))}
          value={preference}
          onChange={choose}
        />
      </Section>
      <Section title={t('widgets')}>
        <Text style={styles.muted}>{t('widgetsHint')}</Text>
        <Choices
          label={t('widgets')}
          options={[
            { value: 'all', label: t('filterAll') },
            { value: 'favorites', label: t('filterFavorites') },
            ...groups.map((group) => ({ value: `group:${group.id}`, label: group.name })),
          ]}
          value={scopeValue(scope)}
          onChange={chooseWidgets}
        />
      </Section>
      <Section title={t('notifications')}>
        <NotificationSettings />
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
  });
