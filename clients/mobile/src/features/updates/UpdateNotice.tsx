import { layout, type MobileColors } from '@homora/design-tokens';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { apkInstaller } from '../../../modules/apk-installer';
import { t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/messages';
import { Button } from '../../ui/components';
import { useStyles } from '../../ui/theme';
import type { Release } from './release';
import { useApkInstall, type ApkInstallPhase } from './useApkInstall';

const FAILURE: Record<'download' | 'mismatch' | 'install', MessageKey> = {
  download: 'updateFailed',
  mismatch: 'updateMismatch',
  install: 'updateInstallFailed',
};

const statusText = (phase: ApkInstallPhase): string | null => {
  if (phase.kind === 'downloading') {
    if (phase.total === null || phase.total <= 0) return t('updateDownloadingUnknown');
    const percent = Math.min(100, Math.round((phase.received / phase.total) * 100));
    return t('updateDownloading', { percent });
  }
  if (phase.kind === 'verifying') return t('updateChecking');
  if (phase.kind === 'permission') return t('updatePermission');
  if (phase.kind === 'installer') return t('updateInstaller');
  if (phase.kind === 'error') return t(FAILURE[phase.reason]);
  return null;
};

/** Says that a newer version exists, and can download it when this build is allowed to. */
export function UpdateNotice({ release, onClose }: { release: Release; onClose?: () => void }) {
  const styles = useStyles(makeStyles);
  const install = useApkInstall();
  const status = statusText(install.phase);
  const canDownload = Boolean(release.downloadUrl && apkInstaller);
  const failed = install.phase.kind === 'error';
  return (
    <View style={styles.notice}>
      <Text style={styles.text}>{t('updateAvailable', { version: release.version })}</Text>
      {status ? (
        <Text accessibilityLiveRegion="polite" style={failed ? styles.error : styles.status}>
          {status}
        </Text>
      ) : null}
      {canDownload ? (
        <Button
          disabled={install.busy}
          label={t('updateDownload')}
          onPress={() => install.start(release)}
        />
      ) : null}
      {install.phase.kind === 'permission' ? (
        <Button label={t('updateAllow')} onPress={install.openSettings} />
      ) : null}
      <Button
        variant="outline"
        label={t('seeRelease')}
        onPress={() =>
          void Linking.openURL(release.page).catch((error: unknown) => console.warn(error))
        }
      />
      {onClose ? <Button variant="ghost" label={t('dismiss')} onPress={onClose} /> : null}
    </View>
  );
}

const makeStyles = (colors: MobileColors) =>
  StyleSheet.create({
    notice: {
      gap: layout.spacing.sm,
      padding: layout.spacing.lg,
      borderRadius: layout.radius.card,
      backgroundColor: colors.emberSoft,
    },
    text: {
      color: colors.ink,
      fontSize: layout.type.body,
      fontFamily: layout.font.nativeSansSemiBold,
    },
    status: {
      color: colors.muted,
      fontSize: layout.type.body,
      fontFamily: layout.font.nativeSansMedium,
    },
    error: {
      color: colors.down,
      fontSize: layout.type.body,
      fontFamily: layout.font.nativeSansSemiBold,
    },
  });
