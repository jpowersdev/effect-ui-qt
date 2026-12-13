// Compiles NodeGui's native addon against the Qt in QT_INSTALL_DIR (the flake's,
// or on macOS the one NodeGui downloads), in place of the prebuilt binary its
// install script downloads, which lacks the patch.
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { availableParallelism } from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

if (process.env.QT_INSTALL_DIR === undefined || process.env.QT_INSTALL_DIR === "") {
  console.error(
    "QT_INSTALL_DIR is unset. Run this inside `nix develop`, or see CONTRIBUTING.md for macOS without Nix."
  )
  process.exit(1)
}

const require = createRequire(import.meta.url)
const nodegui = path.dirname(require.resolve("@nodegui/nodegui/package.json"))
const addon = path.join(nodegui, "build", "Release", "nodegui_core.node")
const stampPath = path.join(nodegui, "build", "Release", ".effect-ui-qt-stamp")
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const patchPath = path.join(root, "patches", "@nodegui__nodegui.patch")

const patchHash = existsSync(patchPath)
  ? createHash("sha256").update(readFileSync(patchPath)).digest("hex")
  : "none"
const expectedStamp = `${patchHash}\n${process.env.QT_INSTALL_DIR}\n`

if (
  existsSync(addon) &&
  existsSync(stampPath) &&
  readFileSync(stampPath, "utf8") === expectedStamp &&
  !process.argv.includes("--force")
) {
  console.log(`NodeGui addon already built: ${addon}`)
  process.exit(0)
}

const cmakeJs = require.resolve("cmake-js/bin/cmake-js", { paths: [nodegui] })
execFileSync(process.execPath, [cmakeJs, "compile", "--parallel", String(availableParallelism())], {
  cwd: nodegui,
  stdio: "inherit"
})
writeFileSync(stampPath, expectedStamp)
console.log(`Built ${addon}`)
