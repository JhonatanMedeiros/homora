# Homora apps for Android and Wear OS

Phone and watch apps described in the [user guide](../docs/user-guide/phone-and-watch.md) and
[ADR 0034](../docs/decisions/0034-device-apps.md). The phone is a Bun workspace package; the watch uses Gradle independently. Root commands do not build the APKs.

| Folder    | App                                               | Stack                                                                                                            |
| --------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `mobile/` | Phone, widgets, sends the connection to the watch | Expo SDK 58, React Native, four local Kotlin modules (`home-screen`, `qr-scanner`, `wear-sync`, `apk-installer`) |
| `wear/`   | Watch app, tile, complications                    | Kotlin, Compose for Wear OS                                                                                      |

CI tests and builds both apps when a pull request touches this folder, shared design tokens, or root workspace configuration. Releases attach signed APKs; see the
[release guide](../docs/maintainers/releases.md#phone-and-watch-apps). The steps below build them yourself.

## Requirements

- Bun from [`.bun-version`](../.bun-version) and Node from [`.nvmrc`](../.nvmrc) for the Android Gradle toolchain.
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
bun install --frozen-lockfile
# The phone imports these compiled; repeat after changing them.
bun run --filter @homora/device-contract --filter @homora/icons build
bun run --filter homora-mobile test
bun run --filter homora-mobile type-check
cd clients/mobile
bun run prebuild --no-install        # generates android/, which is not committed
cd android && ./gradlew :app:assembleRelease
adb install -r app/build/outputs/apk/release/app-release.apk
```

Add `-PreactNativeArchitectures=arm64-v8a` for a smaller APK for a current phone.
The phone pins `react-dom` as a development peer for Expo tooling, matching its React version even
though the app itself renders native views.

The home-screen widgets are a local module, `mobile/modules/home-screen`, described in
[ADR 0060](../docs/decisions/0060-native-home-screen-surfaces.md). Its logic has no Android types and
is tested on the JVM, after the prebuild above:

```sh
cd clients/mobile/android
./gradlew :home-screen:testDebugUnitTest
```

The provider class names are what placed widgets are bound to: keep them.

The in-app update installer is `mobile/modules/apk-installer`. Its path and digest checks have no Android types and
run on the JVM, after the same prebuild:

```sh
cd clients/mobile/android
./gradlew :apk-installer:testDebugUnitTest
```

## Watch

```sh
cd clients/wear
./gradlew :app:testDebugUnitTest :app:assembleRelease
adb connect <watch-address>:<port>   # shown by the watch under wireless debugging, after pairing
adb -s <watch-address>:<port> install -r app/build/outputs/apk/release/app-release.apk
```

## Development against a local server

Release builds require HTTPS. Debug builds also accept `http://10.0.2.2:<port>`, which is the computer running an Android
emulator. Start Homora with `bun run dev`, create a token under Settings › Devices, then:

```sh
cd clients/mobile && bun run android                 # debug build and Metro
cd clients/wear && ./gradlew :app:installDebug
```

Passing the connection between two emulators requires pairing them (Android Studio's device manager). Without pairing,
type the address and token on the watch.

## Shared contract

What the server answers to the apps is defined in
[`@homora/device-contract`](../packages/device-contract/README.md). The phone imports it; the watch reads it with its own
Kotlin code, tested with the same JSON examples.

## Shared design

The phone consumes `@homora/design-tokens` as a Bun workspace dependency. After changing
dependencies, run `bun install` from the repository root and commit `bun.lock`. See the [token workflow](../packages/design-tokens/README.md) for generated CSS,
platform-specific components and the widget limitation.

The structure of the phone app (routes, data layer, theme) is described in
[ADR 0038](../docs/decisions/0038-phone-app-architecture.md).
