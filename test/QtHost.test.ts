// Real Qt widgets in an offscreen window, driven through Qt's own signals.
import { UiSchema } from "@effect/ui"
import { assert, describe, it } from "@effect/vitest"
import { QCheckBox, QLabel, QLineEdit, QPlainTextEdit, QScrollArea, type QWidget } from "@nodegui/nodegui"
import { Effect, Schema } from "effect"
import { Counter } from "../examples/counter/Counter.ts"
import { Showcase } from "../examples/showcase/Showcase.ts"
import { Qt } from "../src/index.ts"
import { QtTest } from "../src/testing/index.ts"

const labelText = (widget: QWidget) => (widget as QLabel).text()
const only = <W extends QWidget>(app: QtTest.MountedApp<any, any, any>, type: new(...args: any) => W): W => {
  const found = app.widgets().filter((w): w is W => w instanceof type)
  assert.strictEqual(found.length, 1, `one ${type.name}`)
  return found[0]!
}

describe("QtHost on real widgets", () => {
  it.effect("runs the counter: clicks, enabled state and the window title", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Counter, {})
      const count = app.find("#count")
      assert.strictEqual(labelText(count), "0")
      assert.isFalse(app.find("Quit").isEnabled())
      yield* app.click("+")
      yield* app.click("+")
      yield* app.click("−")
      assert.strictEqual(labelText(count), "1")
      assert.isTrue(app.find("Quit").isEnabled())
      assert.strictEqual(app.window.windowTitle(), "Effect UI on Qt: 1")
    }))

  it.effect("puts back a controlled edit the Model changed", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Counter, {})
      const field = only(app, QLineEdit)
      yield* app.type(field, "ada")
      assert.strictEqual(field.text(), "ADA")
      yield* app.type(field, " lovelace, countess")
      assert.strictEqual(field.text(), "ADA LOVELACE, CO")
      assert.strictEqual(app.root.model()?.name, "ADA LOVELACE, CO")
      assert.isTrue(field.hasFocus())
    }))

  it.effect("moves, inserts and removes keyed widgets in layout order", () =>
    Effect.gen(function*() {
      const Msg = UiSchema.TaggedEnum({ Reversed: {}, DroppedFirst: {}, Toggled: {} })
      const List = Qt.component({
        name: "List",
        model: Schema.Struct({ items: Schema.Array(Schema.String), banner: Schema.Boolean }),
        message: Msg
      }).make({
        init: () => ({ items: ["a", "b", "c", "d"], banner: false }),
        update: {
          Reversed: ($) => $.evolve({ items: (items) => [...items].reverse() }),
          DroppedFirst: ($) => $.evolve({ items: (items) => items.slice(1) }),
          Toggled: ($) => $.evolve({ banner: (b) => !b })
        },
        view: (h, model) =>
          h.view.style({ flexDirection: "column" }).children(
            h.view.style({ flexDirection: "row" }).children(
              h.button.on("clicked", Msg.Reversed()).children("reverse"),
              h.button.on("clicked", Msg.DroppedFirst()).children("drop"),
              h.button.on("clicked", Msg.Toggled()).children("toggle")
            ),
            model.banner && h.text.children("banner"),
            ...model.items.map((item) => h.text.key(item).children(`item ${item}`))
          )
      })
      const app = yield* QtTest.mount(List, {})
      const items = () => app.texts().filter((t) => !["reverse", "drop", "toggle"].includes(t)).join(" ")
      assert.strictEqual(items(), "item a item b item c item d")
      const labels = new Set(app.widgets().filter((w) => w instanceof QLabel))
      yield* app.click("reverse")
      assert.strictEqual(items(), "item d item c item b item a")
      assert.isTrue(app.widgets().filter((w) => w instanceof QLabel).every((l) => labels.has(l)), "moves reuse widgets")
      yield* app.click("toggle")
      assert.strictEqual(items(), "banner item d item c item b item a")
      yield* app.click("drop")
      yield* app.click("toggle")
      assert.strictEqual(items(), "item c item b item a")
    }))

  it.effect("keeps a hidden tab's widgets and state (keep-alive containers)", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Showcase, {}, { width: 760, height: 520 })
      yield* app.click("Count one")
      yield* app.click("Count one")
      const kept = app.find("one: clicked 2 times")
      yield* app.click("Tab two")
      assert.include(app.texts(), "two: clicked 0 times")
      assert.notInclude(app.texts(), "one: clicked 2 times")
      yield* app.click("Tab one")
      assert.include(app.texts(), "one: clicked 2 times")
      assert.strictEqual(app.find("one: clicked 2 times"), kept, "the same QLabel came back")
    }))

  it.effect("drives checkbox, slider and textarea", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Showcase, {}, { width: 760, height: 520 })
      yield* app.click("Subscribe to updates")
      assert.isTrue((app.find("Subscribe to updates") as QCheckBox).isChecked())
      assert.isTrue(app.root.model()?.subscribed)
      const slider = app.widgets().find((w) => w.constructor.name === "QSlider")!
      yield* app.slide(slider, 80)
      assert.strictEqual(app.root.model()?.volume, 80)
      assert.include(app.texts(), "80")
      yield* app.type(only(app, QPlainTextEdit), "remember the milk")
      assert.strictEqual(app.root.model()?.notes, "remember the milk")
      assert.strictEqual(app.window.windowTitle(), "• Effect UI on Qt: Showcase")
    }))

  it.effect("scrolls and measures through refs", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Showcase, {}, { width: 760, height: 520 })
      const field = only(app, QLineEdit)
      for (let i = 0; i < 15; i++) {
        yield* app.type(field, `task ${i}`)
        yield* app.click("Add")
      }
      const area = only(app, QScrollArea)
      assert.isAbove(area.verticalScrollBar().maximum(), 0, "the list overflows")
      assert.strictEqual(area.verticalScrollBar().value(), 0)
      yield* app.click("Scroll to end")
      assert.strictEqual(area.verticalScrollBar().value(), area.verticalScrollBar().maximum())
      yield* app.click("Measure")
      assert.match(labelText(app.find("#status")), /^The list is \d+×\d+ at \(\d+, \d+\)$/)
    }))

  it.effect("refuses to close with unsaved changes", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Showcase, {}, { width: 760, height: 520 })
      yield* app.click("Subscribe to updates")
      assert.isTrue(yield* app.requestClose(), "stayed open")
      assert.isTrue(app.window.isVisible())
      assert.include(labelText(app.find("#warning")), "Unsaved changes")
    }))

  it.effect("resets a removed style key, hides without taking space, pads leaves", () =>
    Effect.gen(function*() {
      const Msg = UiSchema.TaggedEnum({ Toggled: {} })
      const Styled = Qt.component({ name: "Styled", model: Schema.Boolean, message: Msg }).make({
        init: () => true,
        update: { Toggled: ($) => !$.model },
        view: (h, on) =>
          h.view.style({ flexDirection: "column" }).children(
            h.button.on("clicked", Msg.Toggled()).children("toggle"),
            h.text.attr("id", "hidden").visible(!on).children("hidden"),
            h.text.attr("id", "moved").style(on ? { marginLeft: 40, padding: 7 } : {}).children("moved")
          )
      })
      const app = yield* QtTest.mount(Styled, {})
      const moved = app.find("#moved")
      const button = app.find("toggle")
      assert.strictEqual(moved.geometry().left(), 40)
      const buttonBox = button.geometry()
      assert.strictEqual(moved.geometry().top(), buttonBox.top() + buttonBox.height(), "the hidden label takes no space")
      const padded = moved.sizeHint().width()
      yield* app.click("toggle")
      assert.strictEqual(moved.geometry().left(), 0, "a removed marginLeft resets")
      assert.strictEqual(padded - moved.sizeHint().width(), 14, "padding on a leaf is content margins")
      assert.isTrue(app.find("#hidden").isVisible())
    }))
})
