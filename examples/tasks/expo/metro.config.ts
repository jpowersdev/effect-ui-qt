import { NativeMetro } from "@effect/ui-native/node"
import ExpoMetro from "expo/metro-config"
import { join, resolve } from "node:path"

const app = import.meta.dirname
const shared = resolve(app, "../shared")
const config = ExpoMetro.getDefaultConfig(app)
const upstream = config.resolver?.resolveRequest

// The shared logic lives outside this app, beside the Qt one. Its imports
// (`effect`, including `effect/ui`) must come from this app's node_modules, as if it
// sat in src/: otherwise the bundle holds a second copy of each, from the
// repository's own node_modules. Set before `withEffectUi`, so a release
// build's Vite pre-bundle resolves through it too.
export default NativeMetro.withEffectUi({
  ...config,
  watchFolders: [...(config.watchFolders ?? []), shared],
  resolver: {
    ...config.resolver,
    resolveRequest: (context: any, name: string, platform: string | null) => {
      const from = context.originModulePath.startsWith(shared) && !name.startsWith(".")
        ? { ...context, originModulePath: join(app, "src", "shared.ts") }
        : context
      return upstream != null ? upstream(from, name, platform) : from.resolveRequest(from, name, platform)
    }
  }
})
