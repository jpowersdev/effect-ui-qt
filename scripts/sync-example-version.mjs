// Keeps examples/effect-universe/package.json's @jpowersdev/effect-ui-qt version range
// in sync with the root package version during `changeset version`.
import * as Str from "effect/String"
import { readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const rootPkg = readFileSync(path.join(root, "package.json"), "utf8")
const versionMatch = /"version":\s*"([^"]+)"/.exec(rootPkg)
if (versionMatch === null || versionMatch[1] === undefined) {
  throw new Error("Could not read version from root package.json")
}
const version = versionMatch[1]

const desktopPkgPath = path.join(root, "examples", "effect-universe", "package.json")
const desktopPkg = readFileSync(desktopPkgPath, "utf8")
const pattern = /("@jpowersdev\/effect-ui-qt":\s*")[^"]+(")/
if (!pattern.test(desktopPkg)) {
  throw new Error(`Could not find "@jpowersdev/effect-ui-qt" dependency in ${desktopPkgPath}`)
}
const updated = Str.replace(desktopPkg, pattern, `$1^${version}$2`)
if (updated !== desktopPkg) {
  writeFileSync(desktopPkgPath, updated)
  console.log(`Updated examples/effect-universe/package.json to @jpowersdev/effect-ui-qt@^${version}`)
}
