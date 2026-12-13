// Verifies that importing the public barrels and running QtPlay tests work
// under plain Node (without qode), and that starting QtHost under plain Node
// reports a clear error instead of a raw native addon dlopen failure.
import { assert, describe, it } from "@effect/vitest"
import { Cause, Effect, Exit, Layer, Schema, String as Str } from "effect"
import { UiSchema } from "effect/ui"
import { Locator, TestHost } from "effect/ui/testing"
import { Qt, QtHost, QtKeyboard } from "../src/index.ts"
import { QtPlay, QtTest, TestQtEvents } from "../src/testing/index.ts"

const Msg = UiSchema.TaggedEnum({ Incremented: {}, Reset: {} })

const Counter = Qt.component({ name: "Counter", model: Schema.Finite, message: Msg }).make({
  init: () => 0,
  update: {
    Incremented: ($) => $.model + 1,
    Reset: () => 0
  },
  view: (h, count) =>
    h.view.on(
      "keydown",
      QtKeyboard.match([
        { key: "escape", message: Msg.Reset() },
        { key: "space", message: Msg.Incremented() }
      ])
    ).children(
      h.text.children(`Count: ${count}`),
      h.button.on("clicked", Msg.Incremented()).children("Add")
    )
})

const isQode = Str.includes(process.execPath, "qode")

describe("Node runtime (lazy @nodegui/nodegui)", () => {
  it.effect("imports the full barrels and runs QtPlay without loading Qt", () =>
    Effect.gen(function*() {
      assert.isFunction(QtHost.run)
      assert.isFunction(QtTest.mount)
      const play = yield* QtPlay.make(Counter, {})
      yield* play.click("Add")
      yield* play.pressKey("space")
      yield* play.expect(Locator.text("Count: 2")).toExist()
      yield* play.pressKey("escape")
      yield* play.expect(Locator.text("Count: 0")).toExist()
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point
    }).pipe(Effect.provide(Layer.merge(TestHost.layer(), TestQtEvents.layer))))

  it.effect("explains that QtHost and QtTest require qode when started under plain node", () =>
    Effect.gen(function*() {
      if (isQode) return
      const runExit = yield* Effect.exit(QtHost.run(Counter, {}))
      assert.isTrue(Exit.isFailure(runExit))
      if (Exit.isFailure(runExit)) {
        const message = String(Cause.squash(runExit.cause))
        assert.include(message, "require qode")
        assert.include(message, "QtPlay")
      }
      const mountExit = yield* QtTest.mount(Counter, {}).pipe(Effect.scoped, Effect.exit)
      assert.isTrue(Exit.isFailure(mountExit))
      if (Exit.isFailure(mountExit)) {
        assert.include(String(Cause.squash(mountExit.cause)), "require qode")
      }
      assert.throws(() => QtHost.makeHost(), /require qode/)
    }))
})
