import { Directory, File, Paths } from 'expo-file-system';
import { apkInstaller } from '../../../modules/apk-installer';
import { isPhoneDownloadUrl, type Release } from './release';

export type UpdateFailure = 'download' | 'mismatch' | 'install';

export class UpdateFailed extends Error {
  constructor(readonly reason: UpdateFailure) {
    super(reason);
    this.name = 'UpdateFailed';
  }
}

export type DownloadProgress = { received: number; total: number | null };

const remove = (file: File) => {
  try {
    if (file.exists) file.delete();
  } catch (error) {
    console.warn(error);
  }
};

/**
 * Saves the phone APK in the private cache. The address was already checked; it is checked again
 * here so a later edit cannot download from anywhere else. GitHub redirects that address to its
 * own asset host; when the release includes a digest, the bytes are checked before install.
 */
async function downloadApk(release: Release, onProgress: (progress: DownloadProgress) => void) {
  if (!release.downloadUrl || !isPhoneDownloadUrl(release.downloadUrl, release.version))
    throw new UpdateFailed('download');
  const directory = new Directory(Paths.cache, 'updates');
  directory.create({ intermediates: true, idempotent: true });
  const destination = new File(directory, `homora-phone-${release.version}.apk`);
  try {
    const file = await File.downloadFileAsync(release.downloadUrl, destination, {
      idempotent: true,
      onProgress: ({ bytesWritten, totalBytes }) => {
        const announced = totalBytes > 0 ? totalBytes : (release.size ?? 0);
        onProgress({ received: bytesWritten, total: announced > 0 ? announced : null });
      },
    });
    return file;
  } catch (error) {
    remove(destination);
    console.warn(error);
    throw new UpdateFailed('download');
  }
}

/** Downloads, checks the digest when the release has one, then opens the package installer. */
export async function installRelease(
  release: Release,
  onProgress: (progress: DownloadProgress) => void,
  onVerify: () => void,
) {
  const installer = apkInstaller;
  if (!installer) throw new UpdateFailed('install');
  const file = await downloadApk(release, onProgress);
  if (release.sha256 || release.size !== undefined) onVerify();
  const sizeMismatch = release.size !== undefined && file.size !== release.size;
  if (sizeMismatch) {
    remove(file);
    throw new UpdateFailed('mismatch');
  }
  if (release.sha256) {
    let matches: boolean;
    try {
      matches = await installer.verifySha256(file.uri, release.sha256);
    } catch (error) {
      remove(file);
      console.warn(error);
      throw new UpdateFailed('mismatch');
    }
    if (!matches) {
      remove(file);
      throw new UpdateFailed('mismatch');
    }
  }
  try {
    await installer.install(file.uri);
  } catch (error) {
    console.warn(error);
    throw new UpdateFailed('install');
  }
}
