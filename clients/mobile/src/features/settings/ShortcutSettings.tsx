import { layout, type MobileColors } from '@homora/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useServer } from '../../data/ServerProvider';
import { t } from '../../i18n/i18n';
import { Button } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import { useShortcuts } from '../shortcuts/useShortcuts';
import { SettingsSection } from './SettingsSection';

/** What long-pressing the app icon offers for the server in use, in the order chosen here. */
export function ShortcutSettings() {
  const { connection, status } = useServer();
  if (!connection) return null;
  // Keyed, so that another server starts with its own choice.
  return <Shortcuts key={connection.id} pairing={connection.id} services={status?.services} />;
}

function Shortcuts({
  pairing,
  services,
}: {
  pairing: string;
  services: NonNullable<ReturnType<typeof useServer>['status']>['services'] | undefined;
}) {
  const styles = useStyles(makeStyles);
  const [adding, setAdding] = useState(false);
  const { chosen, available, capacity, name, add, remove, move } = useShortcuts(pairing, services);

  return (
    <SettingsSection title={t('shortcuts')}>
      <Text style={styles.muted}>
        {capacity > 0 ? t('shortcutsHint', { count: capacity }) : t('shortcutsUnsupported')}
      </Text>
      {chosen.length === 0 ? <Text style={styles.muted}>{t('shortcutsNone')}</Text> : null}
      {chosen.map((target, index) => (
        <View key={target} style={styles.shortcut}>
          <Text style={styles.text}>
            {`${index + 1}. ${name(target)}`}
            {capacity > 0 && index >= capacity ? ` · ${t('shortcutNoRoom')}` : ''}
          </Text>
          <View style={styles.actions}>
            <Button
              variant="outline"
              label={t('moveUp')}
              accessibilityLabel={t('moveUpNamed', { name: name(target) })}
              disabled={index === 0}
              onPress={() => move(index, -1)}
            />
            <Button
              variant="outline"
              label={t('moveDown')}
              accessibilityLabel={t('moveDownNamed', { name: name(target) })}
              disabled={index === chosen.length - 1}
              onPress={() => move(index, 1)}
            />
            <Button
              variant="ghost"
              label={t('remove')}
              accessibilityLabel={t('removeNamed', { name: name(target) })}
              onPress={() => remove(target)}
            />
          </View>
        </View>
      ))}
      {available.length > 0 ? (
        <Button
          variant="outline"
          label={t(adding ? 'shortcutAddDone' : 'shortcutAdd')}
          onPress={() => setAdding(!adding)}
        />
      ) : null}
      {adding
        ? available.map((target) => (
            <Button
              key={target}
              variant="ghost"
              label={t('addNamed', { name: name(target) })}
              onPress={() => add(target)}
            />
          ))
        : null}
    </SettingsSection>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    shortcut: { gap: layout.spacing.sm },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: layout.spacing.sm },
    text: { color: colors.ink, fontSize: layout.type.body, fontFamily: layout.font.nativeSansBold },
    muted: { color: colors.muted, fontSize: 13.5, fontFamily: layout.font.nativeSansMedium },
  });
