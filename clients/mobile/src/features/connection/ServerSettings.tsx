import { layout, type MobileColors } from '@homora/design-tokens';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Connection } from '../../data/api';
import { canAddServer, MAX_SERVER_NAME, serverName } from '../../data/connections';
import { useServer } from '../../data/ServerProvider';
import { t } from '../../i18n/i18n';
import { Button, Input } from '../../ui/components';
import { useStyles } from '../../ui/theme';

const warn = (error: unknown) => console.warn(error);

/** The name of the server in use, saved when the person leaves the field. */
function ServerName({ server }: { server: Connection }) {
  const { rename } = useServer();
  const styles = useStyles(makeStyles);
  const [name, setName] = useState(server.name ?? '');
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{t('serverNameLabel')}</Text>
      <Input
        accessibilityLabel={t('serverNameLabel')}
        maxLength={MAX_SERVER_NAME}
        placeholder={serverName({ ...server, name: undefined })}
        returnKeyType="done"
        style={styles.input}
        value={name}
        onChangeText={setName}
        onEndEditing={() => {
          if (name.trim() !== (server.name ?? '')) void rename(server.url, name).catch(warn);
        }}
      />
    </View>
  );
}

export function ServerSettings() {
  const { connection, servers, select, disconnect } = useServer();
  const styles = useStyles(makeStyles);
  const router = useRouter();
  // The list keeps its order on screen; choosing one must not move it under the finger.
  const listed = [...servers].sort((a, b) => a.url.localeCompare(b.url));
  const only = servers.length < 2;

  const confirmRemove = () =>
    Alert.alert(
      t(only ? 'disconnectTitle' : 'removeServerTitle'),
      t(only ? 'disconnectHint' : 'removeServerHint'),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t(only ? 'disconnect' : 'removeServer'),
          style: 'destructive',
          onPress: () =>
            void disconnect().catch(() => Alert.alert(t('reviewTitle'), t('reviewForgetError'))),
        },
      ],
    );

  return (
    <>
      <View accessibilityLabel={t('servers')} accessibilityRole="radiogroup" style={styles.list}>
        {listed.map((server) => {
          const inUse = server.url === connection?.url;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: inUse }}
              key={server.url}
              onPress={() => {
                if (!inUse) void select(server.url).catch(warn);
              }}
              style={[styles.server, inUse && styles.inUse]}
            >
              <Text style={styles.name}>
                {inUse ? `${serverName(server)} · ${t('inUse')}` : serverName(server)}
              </Text>
              <Text style={styles.muted}>{server.url}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.muted}>{t('serversHint')}</Text>
      {connection ? <ServerName key={connection.url} server={connection} /> : null}
      {canAddServer(servers) ? (
        <Button
          variant="outline"
          label={t('addServer')}
          onPress={() => router.push('/add-server')}
        />
      ) : null}
      <Button
        variant="outline"
        label={t(only ? 'disconnect' : 'removeServer')}
        onPress={confirmRemove}
      />
    </>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    list: { gap: layout.spacing.sm },
    server: {
      gap: 3,
      minHeight: layout.control.touch,
      justifyContent: 'center',
      padding: 14,
      borderRadius: 18,
      backgroundColor: colors.cardSoft,
    },
    inUse: { backgroundColor: colors.emberSoft },
    name: {
      color: colors.ink,
      fontSize: layout.type.body,
      fontFamily: layout.font.nativeSansBold,
    },
    field: { gap: 6 },
    label: {
      color: colors.ink,
      fontSize: 13,
      fontFamily: layout.font.nativeSansBold,
    },
    input: { backgroundColor: colors.cardSoft },
    muted: {
      color: colors.muted,
      fontSize: 12.5,
      fontFamily: layout.font.nativeMono,
    },
  });
