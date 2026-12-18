import Constants from 'expo-constants';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { apkInstaller } from '../../../modules/apk-installer';
import { installRelease, UpdateFailed, type UpdateFailure } from './download';
import { isPhoneDownloadUrl, type Release } from './release';

export type ApkInstallPhase =
  | { kind: 'idle' }
  | { kind: 'downloading'; received: number; total: number | null }
  | { kind: 'verifying' }
  | { kind: 'permission' }
  | { kind: 'installer' }
  | { kind: 'error'; reason: UpdateFailure };

let phase: ApkInstallPhase = { kind: 'idle' };
let waiting: Release | null = null;
let running = false;
const listeners = new Set<() => void>();

const emit = (next: ApkInstallPhase) => {
  phase = next;
  for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Only a release build may download. The same flag gates the daily check. */
const releaseBuild = () => Constants.expoConfig?.extra?.release === true;

async function run(release: Release) {
  if (running || !releaseBuild()) return;
  if (!release.downloadUrl || !isPhoneDownloadUrl(release.downloadUrl, release.version)) {
    emit({ kind: 'error', reason: 'download' });
    return;
  }
  const installer = apkInstaller;
  if (!installer) {
    emit({ kind: 'error', reason: 'install' });
    return;
  }
  let allowed: boolean;
  try {
    allowed = installer.canRequestPackageInstalls();
  } catch (error) {
    console.warn(error);
    emit({ kind: 'error', reason: 'install' });
    return;
  }
  if (!allowed) {
    waiting = release;
    emit({ kind: 'permission' });
    return;
  }
  waiting = null;
  running = true;
  emit({ kind: 'downloading', received: 0, total: release.size ?? null });
  try {
    await installRelease(
      release,
      (progress) => emit({ kind: 'downloading', ...progress }),
      () => emit({ kind: 'verifying' }),
    );
    emit({ kind: 'installer' });
  } catch (error) {
    if (!(error instanceof UpdateFailed)) console.warn(error);
    emit({ kind: 'error', reason: error instanceof UpdateFailed ? error.reason : 'download' });
  } finally {
    running = false;
  }
}

let watching = false;
function watchPermission() {
  if (watching) return;
  watching = true;
  AppState.addEventListener('change', (state) => {
    const release = waiting;
    if (state !== 'active' || phase.kind !== 'permission' || !release) return;
    try {
      if (apkInstaller?.canRequestPackageInstalls()) void run(release);
    } catch (error) {
      console.warn(error);
      emit({ kind: 'error', reason: 'install' });
    }
  });
}

/** Shared by Services and About, so a download keeps its progress across those screens. */
export function useApkInstall() {
  const current = useSyncExternalStore(subscribe, () => phase);
  return {
    phase: current,
    busy: current.kind === 'downloading' || current.kind === 'verifying',
    start: (release: Release) => {
      watchPermission();
      void run(release);
    },
    openSettings: () => {
      watchPermission();
      void apkInstaller?.openInstallPermissionSettings().catch((error: unknown) => {
        console.warn(error);
        emit({ kind: 'error', reason: 'install' });
      });
    },
  };
}
