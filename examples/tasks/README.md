# Tasks

A task list whose logic is written once in Effect UI and rendered by two hosts: Qt 6 on the desktop (`@jpowersdev/effect-ui-qt`) and React Native through Expo on Android (`@effect/ui-native`).

![The tasks app on the Qt desktop and on Android](../../docs/tasks-two-hosts.png)

## Layout

| File                                               | Role                                                                |
| -------------------------------------------------- | ------------------------------------------------------------------- |
| [shared/Tasks.ts](shared/Tasks.ts)                 | Shared Model, messages, `init`, `update`, and `head` (no host code) |
| [qt/TasksQt.ts](qt/TasksQt.ts)                     | Qt desktop view, menu bar with shortcuts, and confirmation dialog   |
| [qt/main.ts](qt/main.ts)                           | Desktop entry point (`QtHost.run`)                                  |
| [expo/src/TasksNative.ts](expo/src/TasksNative.ts) | Android touch view and native confirmation alert                    |
| [expo/src/main.ts](expo/src/main.ts)               | Expo entry point (`NativeApp.register`)                             |
| [test/tasks.test.ts](../../test/tasks.test.ts)     | Hostless `Story`, headless `QtPlay`, and real-widget `QtTest` tests |

## How logic is shared

[shared/Tasks.ts](shared/Tasks.ts) defines `TasksLogic` with `Component.define(…).logic(…)` — `init`, `update`, and `head`, with no view or host imports. Each app attaches its own vocabulary and view:

```ts
// Qt desktop
Qt.component(TasksLogic, { message: QtMessage }).make({
  update: { … },
  view: (h, model) => …
})

// React Native (Expo)
Native.component(TasksLogic, { message: NativeMessage }).make({
  update: { … },
  view: (h, model) => …
})
```

Shared messages describe user intent (`ToggledTask`, `ClearedDone`) rather than the gesture — clicking a checkbox on desktop or tapping a row on Android.

Each host can also add platform-specific messages. Both apps ask before clearing completed tasks via a local `RequestedClear` message — Qt opens a `QtCommand.messageBox` and Android shows `Alert.Alert` — and both dispatch the shared `TasksMessage.ClearedDone()` if the user confirms.

## Run

### Qt desktop

From the repository root, inside `nix develop` (see [CONTRIBUTING.md](../../CONTRIBUTING.md)):

```sh
pnpm tasks
```

To run the shared logic, headless Qt, and real-widget tests:

```sh
pnpm test test/tasks.test.ts
```

### Expo (Android)

The Expo app lives in [expo/](expo) with its own dependencies so React Native stays out of the Qt package. The repository's `android` Nix shell provides the Android SDK (platforms 36 and 37, build-tools 37, NDK 27.1), JDK 17, and an Android 16 emulator image.

1. Enter the Android shell and install dependencies:

   ```sh
   nix develop .#android
   cd examples/tasks/expo
   pnpm install --ignore-workspace
   ```

2. Create the emulator once, then start it (using `$ANDROID_EMULATOR_SDK`, which holds the system image — the shell's default `ANDROID_HOME` is the build SDK):

   ```sh
   ANDROID_HOME=$ANDROID_EMULATOR_SDK ANDROID_SDK_ROOT=$ANDROID_EMULATOR_SDK \
     $ANDROID_EMULATOR_SDK/cmdline-tools/*/bin/avdmanager create avd -n effect-ui-tasks \
     -k "system-images;android-36;google_apis;x86_64" -d pixel_7

   ANDROID_HOME=$ANDROID_EMULATOR_SDK ANDROID_SDK_ROOT=$ANDROID_EMULATOR_SDK QT_QPA_PLATFORM=xcb \
     $ANDROID_EMULATOR_SDK/emulator/emulator -avd effect-ui-tasks -gpu swiftshader_indirect &
   ```

3. Build the development client, start Metro, and open the app on the emulator (any free port works in place of `8082`; edits to `src/` or `../shared/` reload live):

   ```sh
   npx expo run:android --no-bundler
   npx expo start --dev-client --port 8082
   adb reverse tcp:8082 tcp:8082
   adb shell am start -a android.intent.action.VIEW \
     -d "exp+effect-ui-tasks://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8082" dev.powers.tasks
   ```

Without an emulator, you can still typecheck and bundle for Android from `examples/tasks/expo`:

```sh
pnpm check   # typecheck with the shared logic
pnpm bundle  # export the Android bundle
```

### Metro config

[expo/metro.config.ts](expo/metro.config.ts) adds `../shared` to Metro's watched folders and resolves imports from `shared/` (`effect`, `effect/ui`) out of `expo/node_modules` instead of the repository root's `node_modules`, avoiding duplicate copies in the bundle. That resolver is configured before `NativeMetro.withEffectUi` so release Vite pre-bundles pick it up too.
