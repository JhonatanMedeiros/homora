# Homora apps for Android and Wear OS

Read-only apps described in the [user guide](../docs/user-guide/phone-and-watch.md) and
[ADR 0034](../docs/decisions/0034-device-apps.md). They are outside the pnpm workspace: `pnpm install`, `pnpm check` and
`pnpm build` at the root do not build them.

| Folder    | App                                               | Stack                                              |
| --------- | ------------------------------------------------- | -------------------------------------------------- |
| `mobile/` | Phone, widgets, sends the connection to the watch | Expo SDK 58, React Native, one local Kotlin module |
| `wear/`   | Watch app, tile, complication                     | Kotlin, Compose for Wear OS                        |

CI tests and builds both apps when a pull request touches this folder. Releases attach signed APKs; see the
[release guide](../docs/maintainers/releases.md#phone-and-watch-apps). The steps below build them yourself.

## Requirements

- Node from [`.nvmrc`](../.nvmrc) and npm.
- JDK 17, with `JAVA_HOME` set.
- Android SDK with `ANDROID_HOME` set. Gradle downloads missing platforms once their licenses are accepted
  (`sdkmanager --licenses`).
- On the phone and the watch: developer options and USB or wireless debugging.

## Signing

The watch receives the connection only if both APKs have the **same application id and signing key**. By default both use
`~/.android/debug.keystore`. If it does not exist, create it:

```sh
keytool -genkeypair -keystore ~/.android/debug.keystore -storepass android -keypass android \
  -alias androiddebugkey -dname "CN=Android Debug,O=Android,C=US" -keyalg RSA -keysize 2048 -validity 10000
```

To use your own key, set these for **both** builds, and keep the key out of the repository:
`HOMORA_KEYSTORE` (absolute path), `HOMORA_KEYSTORE_PASSWORD`, `HOMORA_KEY_ALIAS`, `HOMORA_KEY_PASSWORD`.
Changing the key later requires uninstalling the apps first. Use the same computer, or the same key, for both builds.

## Phone

```sh
cd clients/mobile
npm ci
npm test
npm run type-check
npm run prebuild                     # generates android/, which is not committed
cd android && ./gradlew :app:assembleRelease
adb install -r app/build/outputs/apk/release/app-release.apk
```

Add `-PreactNativeArchitectures=arm64-v8a` for a smaller APK for a current phone.

## Watch

```sh
cd clients/wear
./gradlew :app:testDebugUnitTest :app:assembleRelease
adb connect <watch-address>:<port>   # shown by the watch under wireless debugging, after pairing
adb -s <watch-address>:<port> install -r app/build/outputs/apk/release/app-release.apk
```

## Development against a local server

Release builds require HTTPS. Debug builds also accept `http://10.0.2.2:<port>`, which is the computer running an Android
emulator. Start Homora with `pnpm dev`, create a token under Settings › Devices, then:

```sh
cd clients/mobile && npm run android                 # debug build and Metro
cd clients/wear && ./gradlew :app:installDebug
```

Passing the connection between two emulators requires pairing them (Android Studio's device manager). Without pairing,
type the address and token on the watch.

## Shared design

The phone installs `@homora/design-tokens` from `packages/design-tokens` through its npm lockfile.
After changing the package path or dependencies, run `npm install` in `clients/mobile` and commit
the lockfile. See the [token workflow](../packages/design-tokens/README.md) for generated CSS,
platform-specific components and the widget limitation. The phone currently uses the dark theme.
