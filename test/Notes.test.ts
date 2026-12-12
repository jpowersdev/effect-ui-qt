// The notes example: flows on TestHost (dialogs answered by the recorder),
// then the same app on real widgets.
import { assert, describe, it } from "@effect/vitest"
import { QListWidget, QMainWindow, QMenu, QMenuBar } from "@nodegui/nodegui"
import { Array as Arr, Schema } from "effect"
import { Effect, Layer } from "effect"
import { UiSchema } from "effect/ui"
import { Locator, TestHost } from "effect/ui/testing"
import { Qt, QtCommand } from "../src/index.ts"
// oxlint-disable-next-line effecttsgo/node-builtin-import -- test fixtures on disk; effect's FileSystem and Path need @effect/platform-node, which this package doesn't depend on
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
// oxlint-disable-next-line effecttsgo/node-builtin-import -- test fixtures on disk; effect's FileSystem and Path need @effect/platform-node, which this package doesn't depend on
import { join } from "node:path"
import { Notes, NotesFile } from "../examples/notes/Notes.ts"
import { QtPlay, QtTest, TestQtEvents } from "../src/testing/index.ts"

const layer = Layer.merge(TestHost.layer(), TestQtEvents.layer)
const dir = mkdtempSync(join(tmpdir(), "notes-"))

describe("Notes on TestHost", () => {
  it.effect("adds a note from the menu and saves through the save dialog", () =>
    Effect.gen(function*() {
      const host = yield* TestQtEvents.TestQtHost
      const play = yield* QtPlay.make(Notes, {})
      yield* play.trigger("Add Note")
      yield* play.fill(Locator.attr("id", "title"), "Groceries")
      yield* play.expect(Locator.tag("list")).toHaveSelectedIndex(1)
      const path = join(dir, "saved.json")
      host.answerFileDialog([path])
      yield* play.trigger("Save")
      yield* play.expect(Locator.text("2 notes · Saved saved.json")).toExist()
      const saved = yield* Schema.decodeEffect(Schema.fromJsonString(NotesFile))(readFileSync(path, "utf8"))
      assert.deepStrictEqual(Arr.map(saved.notes, (n) => n.title), ["Welcome", "Groceries"])
      assert.isTrue(Arr.some(host.actions, (a) => a._tag === "FileDialog" && a.options.mode === "save"))
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))

  it.effect("opens a file dropped on the list", () =>
    Effect.gen(function*() {
      const path = join(dir, "dropped.json")
      const file = yield* Schema.encodeEffect(Schema.fromJsonString(NotesFile))({
        notes: [{ title: "From disk", body: "hi" }]
      })
      writeFileSync(path, file)
      const play = yield* QtPlay.make(Notes, {})
      yield* play.drop(Locator.tag("list"), { paths: ["/tmp/picture.png", path] })
      yield* play.expect(Locator.text("1 notes · Opened dropped.json")).toExist()
      yield* play.expect(Locator.attr("id", "title")).toHaveValue("From disk")
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))

  it.effect("asks before quitting with unsaved notes, and quits on Discard", () =>
    Effect.gen(function*() {
      const host = yield* TestQtEvents.TestQtHost
      const events = yield* TestQtEvents.TestQtEvents
      const play = yield* QtPlay.make(Notes, {})
      yield* play.fill(Locator.attr("id", "body"), "changed")
      // Cancel keeps the window and the work.
      host.answerMessageBox(2)
      assert.isTrue(events.requestClose(), "the close was refused")
      yield* play.expect(Locator.attr("id", "body")).toHaveValue("changed")
      assert.isFalse(Arr.some(host.actions, (a) => a._tag === "Quit"))
      host.answerMessageBox(1) // Discard
      yield* play.trigger("Quit")
      assert.isTrue(Arr.some(host.actions, (a) => a._tag === "Quit"))
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))

  it.effect("deletes from the context menu and opens About in its own window", () =>
    Effect.gen(function*() {
      const play = yield* QtPlay.make(Notes, {})
      yield* play.trigger("Add Note")
      yield* play.trigger("Delete")
      yield* play.expect(Locator.text("1 notes", { exact: false })).toExist()
      yield* play.trigger("About Notes")
      yield* play.expect(Locator.tag("window")).toExist()
      yield* play.closeWindow(Locator.tag("window"))
      yield* play.expect(Locator.tag("window")).toBeAbsent()
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))
})

describe("Notes on real widgets", () => {
  it.effect("builds the menu bar, the context menu and the tray icon", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Notes, {}, { width: 720, height: 480 })
      assert.instanceOf(app.window.menuBar(), QMenuBar)
      const menus = Arr.filter(app.widgets(), (w) => w instanceof QMenu)
      // File, Note, Help, the context menu and the tray's menu.
      assert.strictEqual(menus.length, 5)
      yield* app.trigger("Add Note")
      const list = app.find("#notes") as QListWidget
      assert.strictEqual(list.count(), 2)
      assert.strictEqual(list.currentRow(), 1)
      yield* app.pick(list, 0)
      assert.strictEqual(app.root.model()?.selected, 0)
      assert.strictEqual(app.window.windowTitle(), "• Untitled — Notes")
    }))

  it.effect("answers a real message box and cancels a real file dialog", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Notes, {}, { width: 720, height: 480 })
      yield* app.type("#body", "work")
      yield* app.trigger("Quit")
      assert.isDefined(app.dialog(), "the message box is open")
      yield* app.answerMessageBox(2) // Cancel
      assert.isUndefined(app.dialog())
      assert.isTrue(app.window.isVisible())
      yield* app.trigger("Open…")
      yield* app.answerMessageBox(1) // Discard, then the open dialog
      assert.isDefined(app.dialog(), "the file dialog is open")
      yield* app.cancelDialog
      assert.isUndefined(app.dialog())
      assert.strictEqual(app.root.model()?.afterAnswer, "nothing")
    }))

  it.effect("opens and closes a second window", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Notes, {}, { width: 720, height: 480 })
      yield* app.trigger("About Notes")
      const [about] = app.windows()
      assert.instanceOf(about, QMainWindow)
      assert.isTrue(about!.isVisible())
      assert.strictEqual(about!.windowTitle(), "About Notes")
      // Its close button asks the app, which removes it.
      const handled = yield* app.requestClose(about!)
      assert.isTrue(handled, "the app handled the close")
      assert.strictEqual(app.windows().length, 0)
      yield* app.trigger("About Notes")
      yield* app.click("OK")
      assert.strictEqual(app.windows().length, 0)
    }))
})

describe("context menus on single widgets", () => {
  it.effect("opens the list's own context menu on a right-click", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Notes, {}, { width: 720, height: 480 })
      const list = app.find("#notes") as QListWidget
      // Qt::CustomContextMenu: the host shows the element's menu.
      assert.strictEqual(list.property("contextMenuPolicy").toInt(), 3)
      ;(list as any).emitter.emit("customContextMenuRequested", { x: 10, y: 10 })
      yield* app.settle
      const open = Arr.filter(app.widgets(), (w) => w instanceof QMenu && w.isVisible())
      assert.strictEqual(open.length, 1, "one menu popped up")
      ;(open[0] as QMenu).hide()
    }))

  it("accepts only a contextMenu as a widget's child", () => {
    Qt.component({ name: "Typed", model: Schema.Null, message: Schema.Never }).make({
      init: () => null,
      update: ($) => $.model,
      view: (h) =>
        h.view.children(
          h.input.children(h.contextMenu.children(h.action.children("Clear"))),
          // @ts-expect-error a widget's children are its context menu only
          h.input.children(h.text.children("not allowed"))
        )
    })
  })
})

describe("dialogs over the window the user is in", () => {
  it.effect("parents a message box to the window element that asked", () =>
    Effect.gen(function*() {
      const Msg = UiSchema.TaggedEnum({ Asked: {}, Answered: {} })
      const Asker = Qt.component({ name: "Asker", model: Schema.Null, message: Msg }).make({
        init: () => null,
        update: {
          Asked: ($) => $.run(QtCommand.messageBox({ text: "Sure?", buttons: ["Yes", "No"] }, () => Msg.Answered())),
          Answered: ($) => $.model
        },
        view: (h) =>
          h.view.children(
            h.text.children("Main"),
            h.window.title("Settings").size(300, 120).children(
              h.button.on("clicked", Msg.Asked()).children("Ask")
            )
          )
      })
      const app = yield* QtTest.mount(Asker, {})
      // On a desktop, clicking in Settings activates it first.
      app.windows()[0]!.activateWindow()
      yield* app.settle
      yield* app.click("Ask")
      const box = app.dialog()
      assert.isDefined(box)
      assert.strictEqual(box!.parentWidget()?.windowTitle(), "Settings")
      yield* app.answerMessageBox(1)
    }))
})
