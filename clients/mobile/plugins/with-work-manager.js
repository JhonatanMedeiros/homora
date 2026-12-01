// Expo loads config plugins as CommonJS.
// oxlint-disable-next-line typescript/no-require-imports
const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * `expo-background-task` asks for WorkManager 2.10, which on Android 15 runs the background check of
 * a living process while its network is still blocked, so every request fails. Gradle takes the
 * newest version asked for. Drop this when the library asks for 2.11.2 or newer.
 */
const DEPENDENCY = `
// homora-work-manager
dependencies {
    implementation("androidx.work:work-runtime-ktx:2.11.2")
}
`;

module.exports = (config) =>
  withAppBuildGradle(config, (gradle) => {
    if (!gradle.modResults.contents.includes('// homora-work-manager'))
      gradle.modResults.contents += DEPENDENCY;
    return gradle;
  });
