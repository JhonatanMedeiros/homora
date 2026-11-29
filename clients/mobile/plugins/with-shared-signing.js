// Expo loads config plugins as CommonJS.
// oxlint-disable-next-line typescript/no-require-imports
const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * The phone shares its connection with the watch only when both apps have the same application id
 * and signing key. With `HOMORA_KEYSTORE` set, both builds sign with that keystore; without it,
 * both use the debug keystore of the Android tools (`~/.android/debug.keystore`).
 */
const SIGNING = `
// homora-shared-signing
android.signingConfigs.debug {
    def keystore = System.getenv("HOMORA_KEYSTORE")
    storeFile file(keystore ?: "\${System.getProperty('user.home')}/.android/debug.keystore")
    storePassword System.getenv("HOMORA_KEYSTORE_PASSWORD") ?: "android"
    keyAlias System.getenv("HOMORA_KEY_ALIAS") ?: "androiddebugkey"
    keyPassword System.getenv("HOMORA_KEY_PASSWORD") ?: "android"
}
`;

module.exports = (config) =>
  withAppBuildGradle(config, (gradle) => {
    if (!gradle.modResults.contents.includes('// homora-shared-signing'))
      gradle.modResults.contents += SIGNING;
    return gradle;
  });
