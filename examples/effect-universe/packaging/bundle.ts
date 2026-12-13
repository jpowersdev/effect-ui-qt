// Bundles an app into one ES module, main.mjs, with NodeGui's add-on copied
// next to it. qode runs the bundle, so the packaged app needs no node_modules.
//
//   node packaging/bundle.ts <entry.ts> <out dir>
import * as esbuild from "esbuild"

const [entry, outdir] = process.argv.slice(2)
if (!entry || !outdir) {
  console.error("usage: node packaging/bundle.ts <entry.ts> <out dir>")
  process.exit(1)
}

// NodeGui is CommonJS and require()s @paralleldrive/cuid2, which is ESM only.
// Node's require(esm) returns the module without __esModule, so NodeGui's
// __importDefault wraps it and `.default.createId` works. esbuild marks the
// module __esModule, so `.default` is undefined and styled widgets throw.
// Re-exporting it as a plain object makes the two agree.
const requireEsmAsNode: esbuild.Plugin = {
  name: "require-esm-as-node",
  setup(build) {
    build.onResolve(
      { filter: /^@paralleldrive\/cuid2$/ },
      (args) =>
        args.kind === "require-call" && args.pluginData === undefined
          ? { path: args.path, namespace: "plain-cjs", pluginData: args.resolveDir }
          : undefined
    )
    build.onLoad({ filter: /.*/, namespace: "plain-cjs" }, (args) => ({
      contents: `module.exports = { ...require(${JSON.stringify(args.path)}) }`,
      resolveDir: args.pluginData,
      loader: "js",
      pluginData: true
    }))
  }
}

await esbuild.build({
  entryPoints: { main: entry },
  outdir,
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  // NodeGui loads its add-on with require(), which an ES module doesn't have.
  banner: { js: `import { createRequire } from "node:module"; const require = createRequire(import.meta.url);` },
  loader: { ".node": "copy" },
  assetNames: "[name]",
  plugins: [requireEsmAsNode],
  logLevel: "warning"
})
