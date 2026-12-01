// Expo loads this file as CommonJS, with the content of app.json as `config`.
/** A release build takes its version from the release; other builds keep the one in app.json. */
module.exports = ({ config }) => {
  const { HOMORA_VERSION: version, HOMORA_VERSION_CODE: versionCode } = process.env;
  if (!version || !versionCode) return config;
  return {
    ...config,
    version,
    // Only a release looks for a newer one.
    extra: { ...config.extra, release: true },
    android: { ...config.android, versionCode: Number(versionCode) },
  };
};
