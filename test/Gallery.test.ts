// The gallery example: every widget beyond the basics, and pointer events.
import { assert, describe, it } from "@effect/vitest"
import {
  QDateEdit,
  QDoubleSpinBox,
  QLabel,
  QProgressBar,
  QRadioButton,
  QSpinBox,
  QTableWidget,
  QTabWidget,
  QTreeWidget
} from "@nodegui/nodegui"
import { Array as Arr, Effect, Layer, Option } from "effect"
import { Locator, TestHost } from "effect/ui/testing"
import { Gallery } from "../examples/gallery/Gallery.ts"
import { QtPlay, QtTest, TestQtEvents } from "../src/testing/index.ts"

const layer = Layer.merge(TestHost.layer(), TestQtEvents.layer)
const text = (app: QtTest.MountedApp<any, any, any>, id: string) => (app.find(id) as QLabel).text()

describe("Gallery on TestHost", () => {
  it.effect("drives radios, spin boxes, dates and the progress slider", () =>
    Effect.gen(function*() {
      const play = yield* QtPlay.make(Gallery, {})
      yield* play.click("Large")
      yield* play.expect(Locator.text("Large", { exact: true })).toBeChecked()
      yield* play.expect(Locator.text("Medium", { exact: true })).toBeChecked(false)
      yield* play.slide(Locator.attr("id", "quantity"), 4)
      yield* play.setDate(Locator.tag("dateInput"), "2027-01-15")
      yield* play.expect(Locator.attr("id", "summary")).toHaveText(
        "4 × Large at €9.50 = €38.00, delivered 2027-01-15"
      )
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))

  it.effect("picks and activates table rows and tree nodes", () =>
    Effect.gen(function*() {
      const play = yield* QtPlay.make(Gallery, {})
      yield* play.pick(Locator.tag("tabs"), 1)
      yield* play.pick(Locator.tag("table"), 2)
      yield* play.pick(Locator.tag("tree"), "src/QtHost.ts")
      yield* play.activate(Locator.tag("table"), 0)
      yield* play.expect(Locator.attr("id", "picked")).toHaveText("Row 2 · node src/QtHost.ts · opened README.md")
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))

  it.effect("hears clicks, wheels, hovers and drops on a plain view", () =>
    Effect.gen(function*() {
      const play = yield* QtPlay.make(Gallery, {})
      const pad = Locator.attr("id", "pad")
      yield* play.fire(pad, "mouseenter", {})
      yield* play.fire(pad, "mousemove", { x: 12, y: 34 })
      yield* play.click(pad)
      yield* play.fire(pad, "wheel", { deltaY: -2 })
      yield* play.expect(Locator.attr("id", "pointer")).toHaveText("1 clicks · wheel -2 · at 12, 34")
      yield* play.drop(pad, { paths: ["/home/me/photo.jpg"] })
      yield* play.expect(Locator.attr("id", "dropped")).toHaveText("Dropped: /home/me/photo.jpg")
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))
})

describe("Gallery on real widgets", () => {
  it.effect("lays out tabs and groups, and drives every input", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Gallery, {}, { width: 680, height: 420 })
      const tabs = Option.getOrThrow(Arr.findFirst(app.widgets(), (w) => w instanceof QTabWidget)) as QTabWidget
      assert.strictEqual(tabs.currentIndex(), 0)
      // The group box's title sits above its radios, not over them.
      const group = app.find("Size")
      const small = app.find("Small") as QRadioButton
      assert.isAbove(small.geometry().top(), 12, "radios start below the title")
      assert.isBelow(small.geometry().top() + small.geometry().height(), group.geometry().height())
      yield* app.click("Large")
      assert.isTrue((app.find("Large") as QRadioButton).isChecked())
      assert.isFalse((app.find("Medium") as QRadioButton).isChecked(), "the Model turned Medium off")
      const [quantity] = Arr.filter(app.widgets(), (w) => w instanceof QSpinBox)
      yield* app.slide(quantity!, 5)
      const price = Option.getOrThrow(
        Arr.findFirst(app.widgets(), (w) => w instanceof QDoubleSpinBox)
      ) as QDoubleSpinBox
      yield* app.slide(price, 2.25)
      yield* app.setDate(Option.getOrThrow(Arr.findFirst(app.widgets(), (w) => w instanceof QDateEdit)), "2027-03-04")
      assert.strictEqual(text(app, "#summary"), "5 × Large at €2.25 = €11.25, delivered 2027-03-04")
      const [slider] = Arr.filter(app.widgets(), (w) => w.constructor.name === "QSlider")
      yield* app.slide(slider!, 75)
      assert.strictEqual(
        (Option.getOrThrow(Arr.findFirst(app.widgets(), (w) => w instanceof QProgressBar)) as QProgressBar).value(),
        75
      )
    }))

  it.effect("switches tabs, and picks table rows and tree nodes", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Gallery, {}, { width: 680, height: 420 })
      const tabs = Option.getOrThrow(Arr.findFirst(app.widgets(), (w) => w instanceof QTabWidget)) as QTabWidget
      yield* app.pick(tabs, 1)
      assert.strictEqual(app.root.model()?.tab, 1)
      const table = app.find("#files") as QTableWidget
      assert.strictEqual(table.rowCount(), 4)
      assert.strictEqual(table.item(1, 0).text(), "flake.nix")
      yield* app.pick(table, 1)
      assert.strictEqual(app.root.model()?.file, 1)
      const tree = app.find("#tree") as QTreeWidget
      yield* app.pickNode(tree, "kinds.ts")
      assert.strictEqual(app.root.model()?.node, "src/internal/kinds.ts")
      assert.include(text(app, "#picked"), "Row 1 · node src/internal/kinds.ts")
    }))
})
