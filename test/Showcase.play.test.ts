// Logic tests on `effect/ui`'s TestHost: no Qt widgets involved.
import { describe, it } from "@effect/vitest"
import { Array as Arr, Effect, Formatter, Layer } from "effect"
import { Locator, TestHost } from "effect/ui/testing"
import { Showcase, SIZES } from "../examples/showcase/Showcase.ts"
import { QtPlay, TestQtEvents } from "../src/testing/index.ts"

const layer = Layer.merge(TestHost.layer(), TestQtEvents.layer)

describe("Showcase on TestHost", () => {
  it.effect("adds a task from the field with Enter", () =>
    Effect.gen(function*() {
      const play = yield* QtPlay.make(Showcase, {})
      yield* play.type("Ship it", Locator.tag("input"))
      yield* play.expect(Locator.tag("input")).toHaveValue("Ship it")
      yield* play.pressEnter()
      yield* play.expect(Locator.text("4. Ship it")).toExist()
      yield* play.expect(Locator.tag("input")).toHaveValue("")
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))

  it.effect("drives the checkbox, select and slider", () =>
    Effect.gen(function*() {
      const play = yield* QtPlay.make(Showcase, {})
      yield* play.click("Subscribe to updates")
      yield* play.expect(Locator.tag("checkbox")).toBeChecked()
      yield* play.choose(Locator.tag("select"), 2)
      yield* play.expect(Locator.tag("select")).toHaveSelectedIndex(2)
      yield* play.slide(Locator.tag("slider"), 75)
      yield* play.expect(Locator.text("75", { exact: true })).toExist()
      const model = play.root.model()!
      if (model.size !== 2 || SIZES[model.size] !== "Large" || model.volume !== 75 || !model.subscribed) {
        throw new Error(`unexpected model ${Formatter.formatJson(model)}`)
      }
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))

  it.effect("refuses to close with unsaved changes until saved", () =>
    Effect.gen(function*() {
      const play = yield* QtPlay.make(Showcase, {})
      const events = yield* TestQtEvents.TestQtEvents
      const host = yield* TestQtEvents.TestQtHost
      if (events.requestClose()) throw new Error("a saved app refused to close")
      yield* play.click("Subscribe to updates")
      yield* play.requestClose()
      yield* play.expect(Locator.attr("id", "warning")).toExist()
      if (!events.requestClose()) throw new Error("unsaved changes didn't refuse the close")
      yield* play.shortcut("Ctrl+S")
      yield* play.expect(Locator.attr("id", "warning")).toBeAbsent()
      if (events.requestClose()) throw new Error("a saved app refused to close")
      yield* play.shortcut("Ctrl+Q")
      if (!Arr.some(host.actions, (a) => a._tag === "Quit")) throw new Error("Ctrl+Q didn't quit")
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))

  it.effect("focuses the field with Ctrl+L through a ref", () =>
    Effect.gen(function*() {
      const play = yield* QtPlay.make(Showcase, {})
      yield* play.shortcut("Ctrl+L")
      yield* play.expect(Locator.tag("input")).toBeFocused()
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))

  it.effect("keeps a hidden tab's state", () =>
    Effect.gen(function*() {
      const play = yield* QtPlay.make(Showcase, {})
      yield* play.click("Count one")
      yield* play.click("Count one")
      yield* play.click("Tab two")
      yield* play.expect(Locator.text("two: clicked 0 times")).toExist()
      yield* play.click("Tab one")
      yield* play.expect(Locator.text("one: clicked 2 times")).toExist()
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))

  it.effect("hears window keys and resizes", () =>
    Effect.gen(function*() {
      const play = yield* QtPlay.make(Showcase, {})
      yield* play.pressKey("f5")
      yield* play.resize(800, 600)
      yield* play.expect(Locator.text("Window 800×600 · last key f5")).toExist()
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))
})
