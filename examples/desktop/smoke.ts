// Runs the checklist on real widgets, uses it as a person would, saves
// screenshots and exits 0 when everything happened. CI runs it on Linux,
// macOS and Windows with stock NodeGui from npm.
//
//   qode smoke.ts [screenshot directory]
import { mkdirSync } from "node:fs"
import { join } from "node:path"
import { QApplication } from "@nodegui/nodegui"
import { Effect } from "effect"
import { QtTest } from "@jpowersdev/effect-ui-qt/testing"
import { Checklist, platform } from "./Checklist.ts"

const dir = process.argv[2] ?? "screenshots"
mkdirSync(dir, { recursive: true })

const expect = (what: string, ok: boolean) => {
  if (!ok) throw new Error(`expected ${what}`)
  console.log(`ok: ${what}`)
}

const smoke = Effect.gen(function*() {
  const app = yield* QtTest.mount(Checklist, {}, { width: 420, height: 380 })
  yield* app.settle
  console.log(`running on ${platform}`)
  expect("the two starting items", app.texts().includes("Passport") && app.texts().includes("Charger"))
  app.grab(join(dir, "1-start.png"))

  yield* app.type("#draft", "Toothbrush")
  yield* app.click("Add")
  expect("the added item", app.texts().includes("Toothbrush"))
  expect("an emptied field", app.root.model()?.draft === "")

  yield* app.click("Passport")
  yield* app.click("Toothbrush")
  expect("the summary to count two packed", app.texts().includes("2 of 3 packed"))
  expect("the window title to follow the Model", app.window.windowTitle() === "Checklist (2/3)")
  app.grab(join(dir, "2-packed.png"))

  yield* app.click("Clear packed")
  expect("only the unpacked item left", app.root.model()?.items.map((i) => i.label).join() === "Charger")
  app.grab(join(dir, "3-cleared.png"))
})

// On success, quit through Qt rather than process.exit: Qt then tears its
// widgets down in order, which some styles need (Plasma's Breeze crashes in
// exit handlers otherwise). qode ignores process.exitCode, so a failure exits
// directly.
Effect.runPromise(Effect.scoped(smoke)).then(
  () => QApplication.instance().quit(),
  (error) => {
    console.error(error)
    process.exit(1)
  }
)
