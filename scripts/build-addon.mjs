// Compiles NodeGui's native addon against the Qt in QT_INSTALL_DIR (the flake's,
// or on macOS the one NodeGui downloads), in place of the prebuilt binary its
// install script downloads, which lacks the patch.
import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"

if (process.env.QT_INSTALL_DIR === undefined || process.env.QT_INSTALL_DIR === "") {
  console.error(
    "QT_INSTALL_DIR is unset. Run this inside `nix develop`, or see CONTRIBUTING.md for macOS without Nix."
  )
  process.exit(1)
}

const require = createRequire(import.meta.url)
const nodegui = path.dirname(require.resolve("@nodegui/nodegui/package.json"))
const addon = path.join(nodegui, "build", "Release", "nodegui_core.node")

if (existsSync(addon) && !process.argv.includes("--force")) {
  console.log(`NodeGui addon already built: ${addon}`)
  process.exit(0)
}

const cmakeJs = require.resolve("cmake-js/bin/cmake-js", { paths: [nodegui] })
execFileSync(process.execPath, [cmakeJs, "compile", "--parallel", "16"], {
  cwd: nodegui,
  stdio: "inherit"
})
console.log(`Built ${addon}`)
