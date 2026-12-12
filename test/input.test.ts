// Real input on real widgets, through the NodeGui patch's QWidget.simulate.
import { assert, describe, it } from "@effect/vitest"
import { QComboBox, QLabel, QLineEdit, QMenu, QPlainTextEdit } from "@nodegui/nodegui"
import { Array as Arr, Effect, Option, Schema, String as Str } from "effect"
import { UiSchema } from "effect/ui"
// oxlint-disable-next-line effecttsgo/node-builtin-import -- test fixtures on disk; effect's FileSystem and Path need @effect/platform-node, which this package doesn't depend on
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
// oxlint-disable-next-line effecttsgo/node-builtin-import -- test fixtures on disk; effect's FileSystem and Path need @effect/platform-node, which this package doesn't depend on
import { join } from "node:path"
import { Gallery } from "../examples/gallery/Gallery.ts"
import { Notes, NotesFile } from "../examples/notes/Notes.ts"
import { Showcase } from "../examples/showcase/Showcase.ts"
import { Qt } from "../src/index.ts"
import { QtTest } from "../src/testing/index.ts"

const label = (app: QtTest.MountedApp<any, any, any>, id: string) => (app.find(id) as QLabel).text()

describe("keyboard", () => {
  it.effect("keeps a textarea's cursor when the Model rewrites its text", () =>
    Effect.gen(function*() {
      const Msg = UiSchema.TaggedEnum({ Edited: { value: Schema.String } })
      const Shouty = Qt.component({ name: "Shouty", model: Schema.String, message: Msg }).make({
        init: () => "",
        update: { Edited: (_, { value }) => Str.toUpperCase(value) },
        view: (h, text) => h.view.children(h.textarea.value(text).on("input", ({ value }) => Msg.Edited({ value })))
      })
      const app = yield* QtTest.mount(Shouty, {})
      const area = Option.getOrThrow(Arr.findFirst(app.widgets(), (w) => w instanceof QPlainTextEdit)) as QPlainTextEdit
      yield* app.type(area, "ab")
      area.setCursorPosition(1)
      yield* app.type(area, "x")
      assert.strictEqual(area.toPlainText(), "AXB")
      assert.strictEqual(area.cursorPosition(), 2, "the caret stays after what was typed")
    }))

  it.effect("stops typing with keydown's preventDefault", () =>
    Effect.gen(function*() {
      const Msg = UiSchema.TaggedEnum({ Typed: { value: Schema.String }, Blocked: {} })
      const NoX = Qt.component({
        name: "NoX",
        model: Schema.Struct({ value: Schema.String, blocked: Schema.Finite }),
        message: Msg
      }).make({
        init: () => ({ value: "", blocked: 0 }),
        update: {
          Typed: ($, { value }) => $.evolve({ value }),
          Blocked: ($) => $.evolve({ blocked: (n) => n + 1 })
        },
        view: (h, model) =>
          h.view.children(
            h.input.value(model.value)
              .on("input", ({ value }) => Msg.Typed({ value }))
              .on("keydown", ({ key }) => key === "x" ? Msg.Blocked() : undefined, { preventDefault: true })
          )
      })
      const app = yield* QtTest.mount(NoX, {})
      const field = Option.getOrThrow(Arr.findFirst(app.widgets(), (w) => w instanceof QLineEdit))
      yield* app.type(field, "axbx")
      assert.strictEqual((field as QLineEdit).text(), "ab")
      assert.strictEqual(app.root.model()?.blocked, 2)
    }))

  it.effect("fires shortcuts and hears window keys", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Showcase, {}, { width: 760, height: 520 })
      const field = Option.getOrThrow(Arr.findFirst(app.widgets(), (w) => w instanceof QLineEdit)) as QLineEdit
      // A click on the checkbox takes focus from the field.
      yield* app.click("Subscribe to updates")
      assert.isFalse(field.hasFocus())
      assert.strictEqual(app.window.windowTitle(), "• Effect UI on Qt: Showcase")
      yield* app.shortcut("Ctrl+L")
      assert.isTrue(field.hasFocus(), "Ctrl+L focused the field through a ref")
      yield* app.shortcut("Ctrl+S")
      assert.strictEqual(app.window.windowTitle(), "Effect UI on Qt: Showcase")
      // F5 isn't a field's: it reaches the window.
      yield* app.pressKey("Scroll to end", "f5")
      assert.include(label(app, "#info"), "last key f5")
    }))

  it.effect("chooses a select's item with the keyboard", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Showcase, {}, { width: 760, height: 520 })
      const select = Option.getOrThrow(Arr.findFirst(app.widgets(), (w) => w instanceof QComboBox))
      yield* app.choose(select, 2)
      assert.strictEqual(app.root.model()?.size, 2)
      assert.strictEqual((select as QComboBox).currentIndex(), 2)
    }))
})

describe("pointer and drops", () => {
  it.effect("opens a list's context menu with a right-click", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Notes, {}, { width: 720, height: 480 })
      yield* app.rightClick("#notes")
      const open = Arr.filter(app.widgets(), (w): w is QMenu => w instanceof QMenu && w.isVisible())
      assert.strictEqual(open.length, 1)
      open[0]!.hide()
    }))

  // Real time: reading the file runs after the drop.
  it.live("opens a notes file dropped on the list", () =>
    Effect.gen(function*() {
      const path = join(mkdtempSync(join(tmpdir(), "drop-")), "dropped.json")
      const file = yield* Schema.encodeEffect(Schema.fromJsonString(NotesFile))({
        notes: [{ title: "Dropped", body: "" }, { title: "Two", body: "" }]
      })
      writeFileSync(path, file)
      const app = yield* QtTest.mount(Notes, {}, { width: 720, height: 480 })
      yield* app.drop("#notes", { paths: [path] })
      yield* Effect.sleep("100 millis")
      yield* app.settle
      assert.strictEqual(label(app, "#status"), "2 notes · Opened dropped.json")
    }))

  it.effect("hears hover, clicks, double-clicks and the wheel on a plain view", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Gallery, {}, { width: 680, height: 420 })
      yield* app.pick(Option.getOrThrow(Arr.findFirst(app.widgets(), (w) => w.constructor.name === "QTabWidget")), 2)
      yield* app.hover("#pad")
      yield* app.click("#pad")
      yield* app.wheel("#pad", -1)
      assert.match(label(app, "#pointer"), /^1 clicks · wheel -1 · at /)
      yield* app.hover("#pad", false)
      assert.match(label(app, "#pointer"), /outside$/)
      yield* app.drop("#pad", { text: "hello" })
      assert.strictEqual(label(app, "#dropped"), "Dropped: hello")
    }))
})
