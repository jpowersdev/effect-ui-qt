// The app's entry, in place of Expo's `registerRootComponent`: it mounts the
// task list on each surface Android starts, with no React components.
import * as NativeApp from "@effect/ui-native/NativeApp"
import { TasksNative } from "./TasksNative.ts"

NativeApp.register(NativeApp.mount(TasksNative, {}))
