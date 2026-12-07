# Tasks: one app, two hosts

A small task list whose logic is written once and shown by two hosts: Qt on the desktop, and
React Native (through Expo) on Android.

![The tasks app on the Qt desktop and on Android](../../docs/one-app-two-hosts.png)

```
shared/Tasks.ts        the Model, messages and update: no host import
qt/TasksQt.ts          the Qt view, plus a menu bar and a confirmation dialog
qt/main.ts             QtHost.run(TasksQt, {})
expo/src/TasksNative.ts  the touch view, plus the system alert before clearing
expo/src/main.ts       NativeApp.register(NativeApp.mount(TasksNative, {}))
```

`shared/Tasks.ts` defines the component with `Component.define(…).logic(…)`: `init`,
`update` and `head`, but no view. Each host finishes it with its own vocabulary:

```ts
// Qt
Qt.component(TasksLogic, { message: QtMessage }).make({ update: { … }, view: (h, model) => … })
// React Native
Native.component(TasksLogic, { message: NativeMessage }).make({ update: { … }, view: (h, model) => … })
```

Messages name what the user asked for (`ToggledTask`, `ClearedDone`), not the gesture: a click
on a checkbox in Qt, a tap on a row on Android. A host can add messages of its own: both ask
before clearing completed tasks, Qt with a message box (`QtCommand.messageBox`) and Android with
the system alert (`Alert.Alert`), and both answer with the shared `ClearedDone`.

The shared logic is tested once with no host (`Story`), and the Qt app on `TestHost` and on real
widgets: see `test/tasks.test.ts` at the repository root.

## Qt

From the repository root, in `nix develop`:

```sh
pnpm tasks
```

## Expo (Android)

The Expo app is its own project, with its own dependencies, so React Native stays out of the
Qt package. The flake's `android` shell has what it needs: the Android SDK (platforms 36 and
37, build-tools 37, NDK 27.1), JDK 17, and an emulator with an Android 16 image.

```sh
nix develop .#android
cd examples/tasks/expo
pnpm install --ignore-workspace

# Once: an emulator device, then start it.
ANDROID_HOME=$ANDROID_EMULATOR_SDK ANDROID_SDK_ROOT=$ANDROID_EMULATOR_SDK \
  $ANDROID_EMULATOR_SDK/cmdline-tools/*/bin/avdmanager create avd -n effect-ui-tasks \
  -k "system-images;android-36;google_apis;x86_64" -d pixel_7
ANDROID_HOME=$ANDROID_EMULATOR_SDK ANDROID_SDK_ROOT=$ANDROID_EMULATOR_SDK QT_QPA_PLATFORM=xcb \
  $ANDROID_EMULATOR_SDK/emulator/emulator -avd effect-ui-tasks -gpu swiftshader_indirect &

npx expo run:android --no-bundler   # builds and installs the development client
npx expo start --dev-client --port 8082
adb reverse tcp:8082 tcp:8082
adb shell am start -a android.intent.action.VIEW \
  -d "exp+effect-ui-tasks://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8082" dev.powers.tasks
```

Any free port works in place of 8082. Edits to `src/` or `../shared/` reload on the device.
The emulator commands set `ANDROID_HOME` to the SDK that holds the system image; the shell's
own `ANDROID_HOME` is the build SDK, which has none.

`pnpm bundle` bundles for Android without the SDK, and `pnpm check` typechecks the app with
the shared logic.

`metro.config.ts` adds `shared/` to the folders Metro watches, and resolves the shared file's
imports (`effect`, including `effect/ui`) from this app's `node_modules`, as if it sat in `src/`.
Otherwise they'd come from the repository's own `node_modules`, and the bundle would hold two
copies of each. The resolver is set before `NativeMetro.withEffectUi`, so a release build's
Vite pre-bundle uses it too.
