// Runs the Effect Universe browser on real widgets with an offline fixture,
// exercises search and copy-to-clipboard, saves screenshots, and exits 0.
//
//   qode smoke.ts [screenshot directory]
import { QtTest } from "@jpowersdev/effect-ui-qt/testing"
import { QApplication } from "@nodegui/nodegui"
import { Effect } from "effect"
import { mkdirSync } from "node:fs"
import { join } from "node:path"
import { EffectUniverse } from "./EffectUniverse.ts"
import { smokeCatalog } from "./smoke-catalog.ts"
import { darkStyleSheet } from "./style.ts"

const dir = process.argv[2] ?? "screenshots"
mkdirSync(dir, { recursive: true })

const expect = (what: string, ok: boolean) => {
  if (!ok) throw new Error(`expected ${what}`)
  console.log(`ok: ${what}`)
}

const smoke = Effect.gen(function*() {
  QApplication.instance().setStyleSheet(darkStyleSheet)
  const app = yield* QtTest.mount(
    EffectUniverse,
    { initialCatalog: smokeCatalog },
    { width: 920, height: 680 }
  )
  yield* app.settle
  console.log(`running Effect Universe smoke test on ${process.platform}`)
  expect("initial repo rendered", app.texts().includes("anomalyco/opencode"))
  app.grab(join(dir, "1-start.png"))

  yield* app.type("#search", "confect")
  yield* app.settle
  expect("filtered repo rendered", app.texts().includes("rjdellecese/confect"))
  app.grab(join(dir, "2-search.png"))

  yield* app.trigger("Copy Install Command")
  yield* app.settle
  expect("install command copied", app.texts().includes("Copied: pnpm add @confect/core"))
  app.grab(join(dir, "3-copied.png"))
})

Effect.runPromise(Effect.scoped(smoke)).then(
  () => QApplication.instance().quit(),
  (error) => {
    console.error(error)
    process.exit(1)
  }
)
