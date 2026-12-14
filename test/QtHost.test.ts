// Real Qt widgets in an offscreen window, driven through Qt's own signals.
import { assert, describe, it } from "@effect/vitest"
import {
  QAction,
  QApplication,
  QCheckBox,
  QComboBox,
  QLabel,
  QLineEdit,
  QMainWindow,
  QMenu,
  QMenuBar,
  QPlainTextEdit,
  QScrollArea,
  type QWidget
} from "@nodegui/nodegui"
import { Array as Arr, Context, Deferred, Effect, Exit, Layer, Option, Schema, String as Str } from "effect"
import { Component, Renderer, UiSchema, type View } from "effect/ui"
import { Locator, TestHost } from "effect/ui/testing"
import { Qt, QtCommand, QtHost, QtKeyboard, QtSubscription } from "../src/index.ts"
import { QtPlay, QtTest } from "../src/testing/index.ts"
import { Counter } from "./fixtures/counter/Counter.ts"
import { Showcase } from "./fixtures/showcase/Showcase.ts"

const labelText = (widget: QWidget) => (widget as QLabel).text()
const only = <W extends QWidget>(app: QtTest.MountedApp<any, any, any>, type: new(...args: any) => W): W => {
  const found = Arr.filter(app.widgets(), (w): w is W => w instanceof type)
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
            ...Arr.map(model.items, (item) => h.text.key(item).children(`item ${item}`))
          )
      })
      const app = yield* QtTest.mount(List, {})
      const items = () => Arr.join(Arr.filter(app.texts(), (t) => !["reverse", "drop", "toggle"].includes(t)), " ")
      assert.strictEqual(items(), "item a item b item c item d")
      const labels = new Set(Arr.filter(app.widgets(), (w) => w instanceof QLabel))
      yield* app.click("reverse")
      assert.strictEqual(items(), "item d item c item b item a")
      assert.isTrue(
        Arr.every(Arr.filter(app.widgets(), (w) => w instanceof QLabel), (l) => labels.has(l)),
        "moves reuse widgets"
      )
      yield* app.click("toggle")
      assert.strictEqual(items(), "banner item d item c item b item a")
      yield* app.click("drop")
      yield* app.click("toggle")
      assert.strictEqual(items(), "item c item b item a")
    }))

  it.effect("keeps a hidden tab's state (bound children)", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Showcase, {}, { width: 760, height: 520 })
      yield* app.click("Count one")
      yield* app.click("Count one")
      yield* app.click("Tab two")
      assert.include(app.texts(), "two: clicked 0 times")
      assert.notInclude(app.texts(), "one: clicked 2 times")
      yield* app.click("Tab one")
      // The Model survived; its widgets were built again.
      assert.include(app.texts(), "one: clicked 2 times")
    }))

  it.effect("drives checkbox, slider and textarea", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Showcase, {}, { width: 760, height: 520 })
      yield* app.click("Subscribe to updates")
      assert.isTrue((app.find("Subscribe to updates") as QCheckBox).isChecked())
      assert.isTrue(app.root.model()?.subscribed)
      const slider = Option.getOrThrow(Arr.findFirst(app.widgets(), (w) => w.constructor.name === "QSlider"))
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
      const refused = yield* app.requestClose()
      assert.isTrue(refused, "stayed open")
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
      assert.strictEqual(
        moved.geometry().top(),
        buttonBox.top() + buttonBox.height(),
        "the hidden label takes no space"
      )
      const padded = moved.sizeHint().width()
      yield* app.click("toggle")
      assert.strictEqual(moved.geometry().left(), 0, "a removed marginLeft resets")
      assert.strictEqual(padded - moved.sizeHint().width(), 14, "padding on a leaf is content margins")
      assert.isTrue(app.find("#hidden").isVisible())
    }))

  it.effect("lays out a nested hidden subtree again when it's shown", () =>
    Effect.gen(function*() {
      const Msg = UiSchema.TaggedEnum({ Shown: { outer: Schema.Boolean, inner: Schema.Boolean, rows: Schema.Finite } })
      const Model = Schema.Struct({ outer: Schema.Boolean, inner: Schema.Boolean, rows: Schema.Finite })
      const Panel = Qt.component({ name: "Panel", model: Model, message: Msg }).make({
        init: () => ({ outer: true, inner: true, rows: 1 }),
        update: { Shown: (_, shown) => ({ outer: shown.outer, inner: shown.inner, rows: shown.rows }) },
        view: (h, model) =>
          h.view.style({ flex: 1, flexDirection: "row" }).children(
            h.view.style({ flex: 1 }),
            h.view.attr("id", "outer").visible(model.outer).style({ width: 200 }).children(
              h.view.attr("id", "inner").visible(model.inner).style({ flex: 1 }).children(
                h.view.attr("id", "row").style({ flexDirection: "row" }).children(
                  ...Array.from(
                    { length: model.rows },
                    (_, i) => h.text.key(String(i)).attr("id", `cell${i}`).children(`cell ${i}`)
                  )
                )
              )
            )
          )
      })
      const app = yield* QtTest.mount(Panel, {}, { width: 500, height: 300 })
      const size = (id: string) => `${app.find(id).width()}x${app.find(id).height()}`
      const shown = Arr.map(["#outer", "#inner", "#row", "#cell0"], size)
      const show = (outer: boolean, inner: boolean, rows = 1) =>
        Effect.andThen(Effect.sync(() => app.root.send(Msg.Shown({ outer, inner, rows }))), app.settle)
      // Both hidden and shown again in one update each: the panel came back blank.
      yield* show(false, false)
      yield* show(true, true)
      assert.deepStrictEqual(Arr.map(["#outer", "#inner", "#row", "#cell0"], size), shown)
      // The inner one shown first, while its parent is still hidden.
      yield* show(true, false)
      yield* show(false, false)
      yield* show(false, true)
      yield* show(true, true)
      assert.deepStrictEqual(Arr.map(["#outer", "#inner", "#row", "#cell0"], size), shown)
      // Content that changed while hidden.
      yield* show(false, false)
      yield* show(false, false, 2)
      yield* show(true, true, 2)
      assert.strictEqual(app.find("#row").width(), 200)
      assert.isAbove(app.find("#cell1").width(), 0)
      assert.strictEqual(app.find("#cell1").height(), app.find("#cell0").height())
    }))

  it.effect("gives back a removed border's room, and keeps a border the next style has", () =>
    Effect.gen(function*() {
      const Msg = UiSchema.TaggedEnum({ Styled: { step: Schema.Finite } })
      const styles: ReadonlyArray<Qt.Style> = [
        { borderWidth: 10, borderStyle: "solid", borderColor: "red", borderRadius: 12 },
        { borderWidth: 4, borderStyle: "solid", borderColor: "blue", borderRadius: 12 },
        { backgroundColor: "blue", borderRadius: 12 },
        { qss: "border-top: 6px solid red; padding: 7px;" },
        {}
      ]
      const Box = Qt.component({ name: "Box", model: Schema.Finite, message: Msg }).make({
        init: () => 0,
        update: { Styled: (_, { step }) => step },
        view: (h, step) =>
          h.view.children(
            // The same widget through every style.
            h.view.attr("id", "box").style({ width: 200, height: 100, ...styles[step] }).children(
              h.view.attr("id", "inside").style({ flex: 1 })
            )
          )
      })
      const app = yield* QtTest.mount(Box, {})
      const inside = () => {
        const box = app.find("#inside").geometry()
        return `${box.left()},${box.top()} ${box.width()}x${box.height()}`
      }
      const seen = [inside()]
      for (const step of [1, 2, 3, 4]) {
        app.root.send(Msg.Styled({ step }))
        yield* app.settle
        seen.push(inside())
      }
      assert.deepStrictEqual(seen, [
        "10,10 180x80",
        // A border the next style also has stays: the child doesn't cover it.
        "4,4 192x92",
        "0,0 200x100",
        // A raw `qss` border and padding, then none.
        "7,13 186x80",
        "0,0 200x100"
      ])
    }))

  const NamedMsg = UiSchema.TaggedEnum({ Named: { id: Schema.optional(Schema.String) } })
  const NamedBox = Qt.component({ name: "Box", model: Schema.optional(Schema.String), message: NamedMsg }).make({
    init: () => undefined,
    update: { Named: (_, { id }) => id },
    view: (h, id) =>
      h.view.children(
        // A border reaches the layout only when the style selects the box.
        h.view.attr("id", id).style({ width: 200, height: 100, borderWidth: 10, borderStyle: "solid" })
          .children(h.view.attr("id", "inside").style({ flex: 1 }))
      )
  })
  const generated = /^__style_[0-9a-f]{8}_\d+$/

  it.effect("names a styled widget for its style from a counter, and keeps its style through an id", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(NamedBox, {})
      const seen = () => {
        const inside = app.find("#inside")
        const parent = inside.parentWidget()
        const box = inside.geometry()
        return {
          label: `${Str.replace(parent.objectName(), generated, "<counter>")} ${box.left()},${box.top()}`,
          selector: `#${parent.objectName()}`,
          sheet: parent.styleSheet()
        }
      }
      const initial = seen()
      assert.include(initial.sheet, initial.selector)
      const names = [initial.label]
      for (const id of ["box", undefined]) {
        app.root.send(NamedMsg.Named({ id }))
        yield* app.settle
        const next = seen()
        assert.include(next.sheet, next.selector, "inline style re-targets the new objectName")
        names.push(next.label)
      }
      assert.deepStrictEqual(names, ["<counter> 10,10", "box 10,10", "<counter> 10,10"])
    }))

  it.effect("names styled widgets apart across mounts", () =>
    Effect.gen(function*() {
      // Each window has a host of its own; a name one gives out, another mustn't.
      const first = yield* QtTest.mount(NamedBox, {})
      const second = yield* QtTest.mount(NamedBox, {})
      const name = (app: typeof first) => app.find("#inside").parentWidget().objectName()
      assert.match(name(first), generated)
      assert.match(name(second), generated)
      assert.notStrictEqual(name(first), name(second))
    }))

  it.effect("grows a push button to a styled height, and leaves others at Qt's", () =>
    Effect.gen(function*() {
      const Msg = UiSchema.TaggedEnum({ Restyled: {} })
      const Buttons = Qt.component({ name: "Buttons", model: Schema.Boolean, message: Msg }).make({
        init: () => true,
        update: { Restyled: () => false },
        view: (h, sized) =>
          h.view.children(
            h.button.attr("id", "tall").style(sized ? { height: 60 } : {}).on("clicked", Msg.Restyled()).children(
              "Tall"
            ),
            h.view.style({ height: 120 }).children(
              h.button.attr("id", "fill").style({ flex: 1 }).children("Fill"),
              h.button.attr("id", "cover").style({ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 })
                .children("")
            ),
            // Beside a taller view in a row: as Qt sizes it, flex or not.
            h.view.style({ flexDirection: "row" }).children(
              h.view.style({ width: 40, height: 100 }),
              h.button.attr("id", "plain").children("Plain"),
              h.button.attr("id", "wide").style({ flex: 1, minWidth: 64 }).children("Wide")
            )
          )
      })
      const app = yield* QtTest.mount(Buttons, {})
      const natural = app.find("#plain").sizeHint().height()
      assert.isBelow(natural, 60)
      assert.strictEqual(app.find("#tall").height(), 60)
      assert.strictEqual(app.find("#fill").height(), 120)
      assert.strictEqual(app.find("#cover").height(), 120)
      assert.strictEqual(app.find("#plain").height(), natural)
      assert.strictEqual(app.find("#wide").height(), natural)
      yield* app.click("Tall")
      assert.strictEqual(app.find("#tall").height(), natural, "back to Qt's height once unstyled")
    }))

  it.effect("grows a single-line field to a styled height, and leaves others at Qt's", () =>
    Effect.gen(function*() {
      const Msg = UiSchema.TaggedEnum({ Restyled: {} })
      const fields = ["input", "select", "spinBox", "dateInput"] as const
      const Fields = Qt.component({ name: "Fields", model: Schema.Boolean, message: Msg }).make({
        init: () => true,
        update: { Restyled: () => false },
        view: (h, sized) =>
          h.view.style({ width: 300 }).children(
            ...Arr.map(fields, (tag) => h[tag].attr("id", tag).style(sized ? { height: 50 } : {})),
            h.input.attr("id", "plain"),
            h.button.attr("id", "unsize").on("clicked", Msg.Restyled()).children("Unsize"),
            h.view.style({ flexDirection: "row" }).children(
              h.view.style({ width: 40, height: 100 }),
              h.input.attr("id", "beside").style({ flex: 1 })
            )
          )
      })
      const app = yield* QtTest.mount(Fields, {})
      for (const tag of fields) {
        const field = app.find(`#${tag}`)
        assert.isBelow(field.sizeHint().height(), 50, tag)
        assert.strictEqual(field.height(), 50, tag)
        assert.strictEqual(field.width(), 300, `${tag} keeps its width`)
      }
      const natural = app.find("#plain").sizeHint().height()
      assert.strictEqual(app.find("#plain").height(), natural)
      assert.strictEqual(app.find("#beside").height(), natural)
      yield* app.click("Unsize")
      for (const tag of fields) {
        const field = app.find(`#${tag}`)
        assert.strictEqual(field.height(), field.sizeHint().height(), `${tag} back to Qt's height once unstyled`)
      }
    }))
})

describe("closing a mount's scope", () => {
  const native = (node: unknown) => (node as { native: unknown }).native

  it.effect("deletes the app's widgets and its window", () =>
    Effect.gen(function*() {
      const { count, window } = yield* Effect.scoped(Effect.gen(function*() {
        const app = yield* QtTest.mount(Counter, {})
        return { count: app.find("#count"), window: app.window }
      }))
      // NodeGui clears a wrapper when Qt deletes its object.
      assert.isNull(native(count), "a widget of the app")
      assert.isNull(native(window), "the window")
    }))

  it.effect("deletes FlexLayouts before their widgets and disposes nested menus and overlays", () =>
    Effect.gen(function*() {
      const Msg = UiSchema.TaggedEnum({ Ping: {} })
      const Chrome = Qt.component({ name: "Chrome", model: Schema.Void, message: Msg }).make({
        init: () => undefined,
        update: { Ping: () => undefined },
        view: (h) =>
          h.view.attr("id", "outer").children(
            h.menuBar.children(
              h.menu.title("File").children(
                h.action.on("triggered", Msg.Ping()).children("Ping")
              )
            ),
            h.scrollView.attr("id", "scroller").children(
              h.view.attr("id", "inner").children(h.text.children("Row"))
            ),
            h.window.title("Extra").children(h.text.children("Extra body"))
          )
      })
      const created: Array<object> = []
      let outerLayout: unknown
      let innerLayout: unknown
      let scrollContentLayout: unknown
      let outerLayoutBeforeDelete: unknown = "unset"
      let innerLayoutBeforeDelete: unknown = "unset"
      let scrollContentLayoutBeforeDelete: unknown = "unset"
      const captured = yield* Effect.scoped(Effect.gen(function*() {
        const doomed: Array<any> = []
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            for (const node of doomed.splice(0)) {
              if (native(node) !== null) node.delete()
            }
          })
        )
        let opened: QMainWindow | undefined
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            if (opened !== undefined) doomed.push(opened)
          })
        )
        const win = yield* QtHost.openWindow({ width: 320, height: 240 })
        opened = win.window
        const rootLayout = win.root.layout()
        const host = QtHost.makeHost({
          window: win.window,
          onCreate: (node) => created.push(node),
          dispose: (node) => {
            if ("objectName" in node && (node as QWidget).objectName() === "outer") {
              outerLayoutBeforeDelete = native(outerLayout)
              innerLayoutBeforeDelete = native(innerLayout)
              scrollContentLayoutBeforeDelete = native(scrollContentLayout)
            }
            doomed.push(node)
          }
        })
        const services = yield* QtHost.makeWindowServices(win)
        yield* Effect.provideContext(
          Renderer.mount(Chrome, {}, win.root),
          services.pipe(Context.add(Renderer.Renderer, { host }))
        )
        const outer = Option.getOrThrow(
          Arr.findFirst(created, (n): n is QWidget => "objectName" in n && (n as QWidget).objectName() === "outer")
        )
        const inner = Option.getOrThrow(
          Arr.findFirst(created, (n): n is QWidget => "objectName" in n && (n as QWidget).objectName() === "inner")
        )
        const scroller = Option.getOrThrow(
          Arr.findFirst(created, (n): n is QScrollArea => n instanceof QScrollArea)
        )
        outerLayout = outer.layout()
        innerLayout = inner.layout()
        scrollContentLayout = scroller.widget()?.layout()
        const menuBar = Option.getOrThrow(Arr.findFirst(created, (n): n is QMenuBar => n instanceof QMenuBar))
        const menu = Option.getOrThrow(Arr.findFirst(created, (n): n is QMenu => n instanceof QMenu))
        const action = Option.getOrThrow(Arr.findFirst(created, (n): n is QAction => n instanceof QAction))
        const extraWindow = Option.getOrThrow(
          Arr.findFirst(created, (n): n is QMainWindow => n instanceof QMainWindow)
        )
        return { action, extraWindow, menu, menuBar, rootLayout, window: win.window }
      }))
      assert.isNull(outerLayoutBeforeDelete, "outer FlexLayout deleted before outer widget")
      assert.isNull(innerLayoutBeforeDelete, "inner FlexLayout deleted before inner widget")
      assert.isNull(scrollContentLayoutBeforeDelete, "scrollView content FlexLayout deleted before widget")
      assert.isNull(native(captured.rootLayout), "root FlexLayout deleted")
      assert.isNull(native(captured.menuBar), "menuBar disposed")
      assert.isNull(native(captured.menu), "menu disposed")
      assert.isNull(native(captured.action), "action disposed")
      assert.isNull(native(captured.extraWindow), "extra window disposed")
    }))
})

// A handler's update is rendered while Qt is still delivering the event, so a
// widget the update removes must outlive that delivery.
describe("removing a widget from its own event", () => {
  const Msg = UiSchema.TaggedEnum({ Pressed: {} })
  const flips = (view: (h: Qt.H<typeof Msg.Type>, pressed: boolean) => View.Content<typeof Msg.Type>) =>
    Qt.component({ name: "Flips", model: Schema.Boolean, message: Msg }).make({
      init: () => false,
      update: { Pressed: () => true },
      view
    })

  it.effect("fits a scroll view's content beside a scrollbar that appears", () =>
    Effect.gen(function*() {
      // One update makes the content overflow: the scrollbar it brings narrows the viewport after
      // that update's own fit, with no update after it to fit again.
      const app = yield* QtTest.mount(
        flips((h, pressed) =>
          h.view.style({ flex: 1 }).children(
            h.view.key("more").attr("id", "more").style({ width: 80, height: 30 }).on("click", Msg.Pressed()),
            h.scrollView.style({ height: 120 }).children(
              ...Array.from({ length: pressed ? 40 : 1 }, (_, i) => h.text.key(String(i)).children(`Row ${i}`))
            )
          )
        ),
        {},
        { width: 300, height: 260 }
      )
      yield* app.click("#more")
      yield* app.settle
      const area = only(app, QScrollArea)
      assert.isAbove(area.verticalScrollBar().maximum(), 0, "the content overflows")
      // Qt sizes the content widget to the viewport itself; what was left wide was its layout.
      assert.isAtMost(app.find("Row 0").width(), area.viewport().width(), "rows fit beside the scrollbar")
    }))

  it.effect("survives a click whose handler removes the clicked view", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(
        flips((h, pressed) =>
          h.view.children(
            !pressed && h.view.key("tab").attr("id", "tab").style({ width: 80, height: 30 }).on("click", Msg.Pressed()),
            h.text.children(pressed ? "after" : "before")
          )
        ),
        {}
      )
      yield* app.click("#tab")
      yield* app.settle
      assert.deepStrictEqual(app.texts(), ["after"])
      assert.isTrue(app.window.isVisible())
    }))

  it.effect("survives a click that swaps the clicked view's subtree for an equivalent one", () =>
    Effect.gen(function*() {
      const bar = (h: Qt.H<typeof Msg.Type>) =>
        h.view.attr("id", "tab").style({ width: 80, height: 30 }).on("click", Msg.Pressed()).children(
          h.text.children("Tab")
        )
      const app = yield* QtTest.mount(
        flips((h, pressed) =>
          h.view.children(
            pressed
              ? h.view.key("side").style({ flexDirection: "row" }).children(bar(h), h.text.children("side"))
              : h.view.key("top").style({ flexDirection: "column" }).children(bar(h), h.text.children("top"))
          )
        ),
        {}
      )
      yield* app.click("#tab")
      yield* app.settle
      assert.deepStrictEqual(app.texts(), ["Tab", "side"])
      // The new bar takes clicks like the old one.
      yield* app.click("#tab")
      yield* app.settle
      assert.isTrue(app.window.isVisible())
    }))

  it.effect("survives a button whose click replaces it with a label", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(
        flips((h, pressed) =>
          h.view.children(
            pressed
              ? h.text.key("done").children("Done")
              : h.button.key("go").on("clicked", Msg.Pressed()).children("Go")
          )
        ),
        {}
      )
      const go = app.find("Go")
      yield* app.click("Go")
      yield* app.settle
      assert.deepStrictEqual(app.texts(), ["Done"])
      // NodeGui clears a wrapper when Qt deletes its object.
      assert.isNull((go as unknown as { native: unknown }).native, "the removed button is deleted, not kept")
      assert.isTrue(app.window.isVisible())
    }))

  it.effect("survives removing the focused input from its own event", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(
        flips((h, pressed) =>
          h.view.children(
            !pressed && h.input.key("name").focused(true).on("enter", Msg.Pressed()),
            h.text.children(pressed ? "sent" : "typing")
          )
        ),
        {}
      )
      const field = only(app, QLineEdit)
      yield* app.type(field, "ada")
      yield* app.pressEnter(field)
      yield* app.settle
      assert.deepStrictEqual(app.texts(), ["sent"])
      assert.isTrue(app.window.isVisible())
    }))

  it.effect("survives removing a controlled input from its own input event", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(
        flips((h, pressed) =>
          h.view.children(
            !pressed && h.input.key("field").value("a").on("input", Msg.Pressed()),
            h.text.children(pressed ? "gone" : "present")
          )
        ),
        {}
      )
      yield* app.type(only(app, QLineEdit), "b")
      yield* app.settle
      assert.deepStrictEqual(app.texts(), ["gone"])
      assert.isTrue(app.window.isVisible())
    }))
})

describe("hardening and lifecycle guarantees", () => {
  it.effect("re-applies object-valued props after they were removed", () =>
    Effect.gen(function*() {
      const StepMsg = UiSchema.TaggedEnum({ Set: { on: Schema.Boolean } })
      const items = ["Alpha", "Beta"] as const
      const App = Qt.component({ name: "Reapply", model: Schema.Boolean, message: StepMsg }).make({
        init: () => true,
        update: { Set: (_, { on }) => on },
        view: (h, on) =>
          h.view.children(
            on ? h.select.attr("id", "sel").options(items) : h.select.attr("id", "sel"),
            on
              ? h.view.attr("id", "box").style({ width: 120, height: 40 })
              : h.view.attr("id", "box")
          )
      })
      const app = yield* QtTest.mount(App, {})
      const sel = app.find("#sel") as QComboBox
      assert.strictEqual(sel.count(), 2)
      assert.strictEqual(app.find("#box").width(), 120)
      app.root.send(StepMsg.Set({ on: false }))
      yield* app.settle
      assert.strictEqual(sel.count(), 0)
      app.root.send(StepMsg.Set({ on: true }))
      yield* app.settle
      assert.strictEqual(sel.count(), 2, "combo box options re-applied after omission")
      assert.strictEqual(app.find("#box").width(), 120, "style re-applied after omission")
    }))

  it.effect("restores default values when setter-backed props are omitted", () =>
    Effect.gen(function*() {
      const Toggle = UiSchema.TaggedEnum({ Set: { locked: Schema.Boolean } })
      const App = Qt.component({ name: "ResetProps", model: Schema.Boolean, message: Toggle }).make({
        init: () => true,
        update: { Set: (_, { locked }) => locked },
        view: (h, locked) =>
          h.view.children(
            locked
              ? h.input.attr("id", "field").enabled(false).readOnly(true).placeholder("Locked").tooltip("Tip")
              : h.input.attr("id", "field")
          )
      })
      const app = yield* QtTest.mount(App, {})
      const field = app.find("#field") as QLineEdit
      assert.isFalse(field.isEnabled())
      assert.isTrue(field.property("readOnly").toBool())
      assert.strictEqual(field.placeholderText(), "Locked")
      assert.strictEqual(field.toolTip(), "Tip")
      app.root.send(Toggle.Set({ locked: false }))
      yield* app.settle
      assert.isTrue(field.isEnabled())
      assert.isFalse(field.property("readOnly").toBool())
      assert.strictEqual(field.placeholderText(), "")
      assert.strictEqual(field.toolTip(), "")
    }))

  it.effect("filters window key presses and shortcuts for hidden subtrees via Host.visible", () =>
    Effect.gen(function*() {
      const KeyMsg = UiSchema.TaggedEnum({ Key: {}, Shortcut: {} })
      const Child = Qt.component({ name: "KeyChild", model: Schema.Finite, message: KeyMsg }).make({
        init: () => 0,
        update: {
          Key: ($) => $.model + 1,
          Shortcut: ($) => $.model + 10
        },
        subscriptions: () => [
          QtSubscription.onKeyPress(({ key }) => key === "f5" ? KeyMsg.Key() : undefined),
          QtSubscription.shortcuts([{ keys: "Ctrl+K", message: KeyMsg.Shortcut() }])
        ],
        view: (h, count) => h.text.attr("id", "child-count").children(`count:${count}`)
      })
      const ParentMsg = UiSchema.TaggedEnum({ Show: { shown: Schema.Boolean } })
      const Parent = Qt.component({
        name: "KeyParent",
        model: Schema.Boolean,
        message: ParentMsg,
        children: () => ({ child: Component.child(Child, { key: "child", props: {} }) })
      }).make({
        init: () => false,
        update: { Show: (_, { shown }) => shown },
        view: (h, shown) =>
          h.view.children(
            h.button.attr("id", "btn").children("Focus"),
            h.view.visible(shown).children(h.children.child())
          )
      })
      const app = yield* QtTest.mount(Parent, {})
      yield* app.pressKey("#btn", "f5")
      yield* app.shortcut("Ctrl+K")
      assert.strictEqual((app.find("#child-count") as QLabel).text(), "count:0", "hidden child ignores window input")
      app.root.send(ParentMsg.Show({ shown: true }))
      yield* app.settle
      yield* app.pressKey("#btn", "f5")
      yield* app.shortcut("Ctrl+K")
      assert.strictEqual((app.find("#child-count") as QLabel).text(), "count:11", "shown child hears window input")
    }))

  it.effect("marks window keypress payloads editable when a text field holds focus", () =>
    Effect.gen(function*() {
      const KeyMsg = UiSchema.TaggedEnum({ Blocked: {}, Allowed: {} })
      const App = Qt.component({
        name: "EditableWindowKey",
        model: Schema.Struct({ blocked: Schema.Finite, allowed: Schema.Finite }),
        message: KeyMsg
      }).make({
        init: () => ({ blocked: 0, allowed: 0 }),
        update: {
          Blocked: ($) => $.evolve({ blocked: (n) => n + 1 }),
          Allowed: ($) => $.evolve({ allowed: (n) => n + 1 })
        },
        subscriptions: () => [
          QtSubscription.onKeyPress(QtKeyboard.match([
            { key: "f5", message: KeyMsg.Blocked() },
            { key: "f6", message: KeyMsg.Allowed(), whileTyping: true }
          ]))
        ],
        view: (h) => h.view.children(h.input.attr("id", "edit"), h.button.attr("id", "btn").children("Other"))
      })
      const app = yield* QtTest.mount(App, {})
      yield* app.pressKey("#edit", "f5")
      yield* app.pressKey("#edit", "f6")
      assert.deepStrictEqual(app.root.model(), { blocked: 0, allowed: 1 })
      yield* app.pressKey("#btn", "f5")
      assert.deepStrictEqual(app.root.model(), { blocked: 1, allowed: 1 })
    }))

  it.effect("completes MainWindow.closed if QtHost.layer onOpen closes the window synchronously", () =>
    Effect.gen(function*() {
      const { closed } = yield* QtHost.MainWindow
      const done = yield* Deferred.isDone(closed)
      assert.isTrue(done)
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- tests QtHost.layer's own initialization order
    }).pipe(Effect.provide(QtHost.layer({ onOpen: (window) => window.close() }))))

  it.effect("skips sibling global listeners unsubscribed during dispatch", () =>
    Effect.gen(function*() {
      const win = yield* QtHost.openWindow()
      const ctx = yield* QtHost.makeWindowServices(win)
      const events = Context.get(ctx, QtSubscription.GlobalEvents)
      const calls: Array<string> = []
      let offSecond = () => {}
      events.listen("resize", () => {
        calls.push("first")
        offSecond()
      })
      offSecond = events.listen("resize", () => {
        calls.push("second")
      })
      win.window.show()
      QApplication.instance().processEvents()
      calls.length = 0
      win.window.resize(512, 340)
      QApplication.instance().processEvents()
      assert.deepStrictEqual(calls, ["first"])
    }))

  it.effect("gates title() by tag, rejects tabs in QtPlay.activate, and toggles checkable actions in QtPlay.click", () =>
    Effect.gen(function*() {
      const ActionMsg = UiSchema.TaggedEnum({ Toggled: { checked: Schema.Boolean } })
      const App = Qt.component({ name: "CheckableAction", model: Schema.Boolean, message: ActionMsg }).make({
        init: () => false,
        update: { Toggled: (_, { checked }) => checked },
        view: (h, checked) => {
          // @ts-expect-error title() is gated to group, tab, window and menu tags
          assert.isFunction(() => h.view.title("nope"))
          return h.view.children(
            h.tabs.children(h.tab.title("One").children(h.text.children("Page"))),
            h.menuBar.children(
              h.menu.title("File").children(
                h.action.checkable(true).checked(checked).on(
                  "triggered",
                  ({ checked }) => ActionMsg.Toggled({ checked })
                ).children("Auto Save")
              )
            )
          )
        }
      })
      const play = yield* QtPlay.make(App, {})
      const exit = yield* Effect.exit(play.activate(Locator.tag("tabs"), 0))
      assert.isTrue(Exit.isFailure(exit))
      yield* play.click("Auto Save")
      assert.isTrue(play.root.model())
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- isolated TestHost test
    }).pipe(Effect.provide(Layer.empty.pipe(Layer.merge(TestHost.layer())))))

  it.effect("releases click swallowing when a child removes its click handler", () =>
    Effect.gen(function*() {
      const ClickMsg = UiSchema.TaggedEnum({ Child: {}, Parent: {}, Detach: {} })
      const App = Qt.component({
        name: "UnwireClick",
        model: Schema.Struct({ child: Schema.Finite, parent: Schema.Finite, listen: Schema.Boolean }),
        message: ClickMsg
      }).make({
        init: () => ({ child: 0, parent: 0, listen: true }),
        update: {
          Child: ($) => $.evolve({ child: (n) => n + 1 }),
          Parent: ($) => $.evolve({ parent: (n) => n + 1 }),
          Detach: ($) => $.evolve({ listen: false })
        },
        view: (h, model) =>
          h.view.attr("id", "parent").style({ width: 120, height: 60 }).on("click", ClickMsg.Parent()).children(
            model.listen
              ? h.view.attr("id", "child").style({ width: 100, height: 40 }).on("click", ClickMsg.Child())
              : h.view.attr("id", "child").style({ width: 100, height: 40 })
          )
      })
      const app = yield* QtTest.mount(App, {})
      yield* app.click("#child")
      assert.deepStrictEqual(app.root.model(), { child: 1, parent: 0, listen: true })
      app.root.send(ClickMsg.Detach())
      yield* app.settle
      yield* app.click("#child")
      assert.deepStrictEqual(app.root.model(), { child: 1, parent: 1, listen: false })
    }))

  it.effect("does not open dialogs when AbortSignal is already aborted", () =>
    Effect.gen(function*() {
      let opened = 0
      const win = yield* QtHost.openWindow()
      const ctx = yield* QtHost.makeWindowServices(win, {
        onDialog: () => {
          opened++
        }
      })
      const host = Context.get(ctx, Qt.Host)
      const signal = AbortSignal.abort()
      const files = yield* Effect.promise(() => host.fileDialog({ mode: "open" }, signal))
      const choice = yield* Effect.promise(() => host.messageBox({ text: "Hi", buttons: ["OK"] }, signal))
      assert.deepStrictEqual(files, [])
      assert.isUndefined(choice)
      assert.strictEqual(opened, 0)
    }))

  it.effect("parents dialogs within the requesting root's window stack", () =>
    Effect.gen(function*() {
      const ModalMsg = UiSchema.TaggedEnum({ Ask: {}, Done: {} })
      const Secondary = Qt.component({ name: "Secondary", model: Schema.Boolean, message: ModalMsg }).make({
        init: () => true,
        update: { Ask: ($) => $.model, Done: ($) => $.model },
        view: (h) => h.view.children(h.window.title("Other Root").size(240, 120).children(h.text.children("Other")))
      })
      const Asker = Qt.component({ name: "Asker", model: Schema.Boolean, message: ModalMsg }).make({
        init: () => false,
        update: {
          Ask: ($) => $.run(QtCommand.messageBox({ text: "Mine?", buttons: ["OK"] }, () => ModalMsg.Done())),
          Done: () => true
        },
        view: (h) => h.view.children(h.button.on("clicked", ModalMsg.Ask()).children("Ask"))
      })
      const first = yield* QtTest.mount(Secondary, {})
      const second = yield* QtTest.mount(Asker, {})
      assert.strictEqual(first.windows().length, 1)
      yield* second.click("Ask")
      const dialog = second.dialog()
      assert.isDefined(dialog)
      assert.strictEqual(dialog!.parentWidget(), second.window)
      yield* second.answerMessageBox(0)
    }))

  it.effect("validates widget ids, non-qss style values and tree node uniqueness", () =>
    Effect.sync(() => {
      const host = QtHost.makeHost()
      const view = host.createElement("view", {}) as QWidget
      assert.throws(() => host.setAttr(view, "id", "bad id"), /Invalid widget id/)
      assert.throws(() => host.setAttr(view, "id", "a{b}"), /Invalid widget id/)
      assert.throws(() => host.setProp(view, "style", { color: "red; background: blue" }), /style\.qss/)
      const tree = host.createElement("tree", {})
      assert.throws(() => host.setProp(tree, "nodes", [{ id: "dup" }, { id: "dup" }]), /Duplicate tree node id/)
      const cycle: { id: string; children?: Array<any> } = { id: "root" }
      cycle.children = [cycle]
      assert.throws(() => host.setProp(tree, "nodes", [cycle]), /Circular tree node/)
    }))
})
