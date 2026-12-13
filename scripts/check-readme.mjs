// Extracts the Quick Start `main.mts` snippet from README.md and
// site/src/content/docs/getting-started.mdx, checks they match, typechecks
// it against the local package, and (when QODE is set) runs it offscreen to
// verify it mounts and quits cleanly.
import * as Arr from "effect/Array"
import * as Formatter from "effect/Formatter"
import * as Str from "effect/String"
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

/** @param {string} filePath */
const extractMainMts = (filePath) => {
  const source = readFileSync(filePath, "utf8")
  const match = /```ts\n(\/\/ main\.mts\n[\s\S]*?)```/.exec(source)
  if (match === null) {
    throw new Error(`Could not find a \`\`\`ts // main.mts snippet in ${filePath}`)
  }
  return match[1] ?? ""
}

const readmeSnippet = extractMainMts(path.join(root, "README.md"))
const guideSnippet = extractMainMts(path.join(root, "site", "src", "content", "docs", "getting-started.mdx"))

/** @param {string} code */
const stripImports = (code) => {
  const normalized = Str.replace(Str.trim(code), /\r\n/g, "\n")
  return Arr.join(
    Arr.filter(Str.split(normalized, "\n"), (line) => !Str.startsWith(line, "import ")),
    "\n"
  )
}

if (stripImports(readmeSnippet) !== stripImports(guideSnippet)) {
  console.error("README.md and site/src/content/docs/getting-started.mdx main.mts snippets have drifted!")
  process.exit(1)
}

const dir = mkdtempSync(path.join(root, ".readme-check-"))
try {
  const entry = path.join(dir, "main.mts")
  writeFileSync(entry, readmeSnippet)
  const tsconfig = path.join(dir, "tsconfig.json")
  const srcIndex = path.join(root, "src", "index.ts")
  writeFileSync(
    tsconfig,
    Formatter.formatJson({
      extends: path.join(root, "tsconfig.json"),
      compilerOptions: {
        paths: {
          "@jpowersdev/effect-ui-qt": [srcIndex]
        }
      },
      include: [],
      files: [entry]
    })
  )

  const tsrs = path.join(root, "node_modules", ".bin", "tsrs")
  execFileSync(tsrs, ["-p", tsconfig], { cwd: root, stdio: "inherit" })
  console.log("Typechecked README.md and getting-started.mdx main.mts snippets.")

  const qode = process.env.QODE
  if (qode !== undefined && qode !== "") {
    const withLocalImport = Str.replace(
      readmeSnippet,
      /"@jpowersdev\/effect-ui-qt"/g,
      Formatter.formatJson(srcIndex)
    )
    const runnable = Str.replace(
      withLocalImport,
      'QtHost.run(Counter, {}, { window: { title: "Counter", width: 320, height: 140 } })',
      'QtHost.run(Counter, {}, { window: { title: "Counter", width: 320, height: 140 }, onOpen: (w) => { setTimeout(() => w.close(), 100) } })'
    )
    const runFile = path.join(dir, "run.mts")
    writeFileSync(runFile, runnable)
    execFileSync(qode, [runFile], {
      cwd: root,
      stdio: "inherit",
      timeout: 15_000,
      env: { ...process.env, QT_QPA_PLATFORM: "offscreen" }
    })
    console.log("Ran README.md Counter example offscreen under qode.")
  } else {
    console.log("QODE is unset; skipped offscreen execution (run inside `nix develop` to execute).")
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
