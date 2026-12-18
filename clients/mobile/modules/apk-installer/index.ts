import { requireOptionalNativeModule } from 'expo';

type ApkInstaller = {
  /** True when Android will let this app ask the package installer to run. */
  canRequestPackageInstalls(): boolean;
  /** Opens the unknown-apps setting for this app, which is `dev.homora.app` in a release build. */
  openInstallPermissionSettings(): Promise<void>;
  /** True when the file's SHA-256 is `expectedHex`. The file must sit in the private updates cache. */
  verifySha256(path: string, expectedHex: string): Promise<boolean>;
  /** Deletes APKs left in the private updates cache by an earlier run. */
  clearCachedApks(): void;
  /** Hands the cached APK to the Android package installer through a `content://` URI. */
  install(path: string): Promise<void>;
};

/** Null outside Android builds that include the module. */
export const apkInstaller = requireOptionalNativeModule<ApkInstaller>('ApkInstaller');
