// The optional Renderer.Host hooks: hot, removeChildren, unmounting.
import { assert, describe, it } from "@effect/vitest"
import { QLabel, QWidget } from "@nodegui/nodegui"
import { Effect, type Scope } from "effect"
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { fileURLToPath, pathToFileURL } from "node:url"
import { QtHost, QtHot } from "../src/index.ts"
import { QtTest } from "../src/testing/index.ts"

// A component module the tests rewrite. `label` goes in its view; `model`
// is its Model Schema's source.
const dir = new URL("./.hot/", import.meta.url)
mkdirSync(dir, { recursive: true })
let fixtures = 0
const fixture = (label: string, model = "Schema.Number") => `
import { UiSchema } from "effect/ui"
import { Schema } from "effect"
import { Qt } from "../../src/index.ts"
export const Msg = UiSchema.TaggedEnum({ Clicked: {} })
export const LABELS = [${JSON.stringify(label)}]
export const Hot = Qt.component({ name: "Hot", model: ${model}, message: Msg }).make({
  init: () => 0 as any,
  update: { Clicked: ($) => ($.model as number) + 1 },
  view: (h, count) =>
    h.view.style({ flexDirection: "column" }).children(
      h.button.on("clicked", Msg.Clicked()).children("click"),
      h.text.attr("id", "label").children(${JSON.stringify(label)} + " " + String(count))
    )
})
`
const writeFixture = (source: string): URL => {
  const url = new URL(`Hot${++fixtures}.ts`, dir)
  writeFileSync(url, source)
  return url
}

// Mounts the fixture's component, imported as the app would.
const mountHot = (url: URL): Effect.Effect<QtTest.MountedApp<any, any, any>, never, Scope.Scope> =>
  Effect.flatMap(Effect.promise(() => import(url.href)), ({ Hot }) => QtTest.mount(Hot, {}))

const label = (app: QtTest.MountedApp<any, any, any>) => (app.find("#label") as QLabel).text()

describe("hot", () => {
  it.effect("swaps a component's code and keeps its state", () =>
    Effect.gen(function*() {
      const url = writeFixture(fixture("before"))
      const app = yield* mountHot(url)
      yield* app.click("click")
      yield* app.click("click")
      assert.strictEqual(label(app), "before 2")
      writeFileSync(url, fixture("after"))
      assert.strictEqual(yield* Effect.promise(() => QtHot.reload(url)), "swapped")
      yield* app.settle
      assert.strictEqual(label(app), "after 2", "new view, same Model")
      yield* app.click("click")
      assert.strictEqual(label(app), "after 3")
    }))

  it.effect("asks for a restart when the module exports no components", () =>
    Effect.gen(function*() {
      const url = new URL(`Plain${++fixtures}.ts`, dir)
      writeFileSync(url, "export const SIZES = [1]\n")
      yield* mountHot(writeFixture(fixture("before")))
      yield* Effect.promise(() => import(url.href))
      writeFileSync(url, "export const SIZES = [2]\n")
      assert.strictEqual(yield* Effect.promise(() => QtHot.reload(url)), "restart")
    }))

  it.effect("asks for a restart when the state no longer fits", () =>
    Effect.gen(function*() {
      const url = writeFixture(fixture("before"))
      const app = yield* mountHot(url)
      writeFileSync(url, fixture("after", "Schema.String"))
      assert.strictEqual(yield* Effect.promise(() => QtHot.reload(url)), "restart")
      yield* app.settle
      assert.strictEqual(label(app), "before 0", "the running code is kept")
    }))

  it.effect("watches a directory and reloads what changes", () =>
    Effect.gen(function*() {
      const url = writeFixture(fixture("before"))
      const app = yield* mountHot(url)
      let resolve!: (outcome: QtHot.Outcome) => void
      const reloaded = new Promise<QtHot.Outcome>((r) => resolve = r)
      yield* QtHot.watch([dir], { onReload: (_file, outcome) => resolve(outcome) })
      yield* Effect.promise(() => new Promise((r) => setTimeout(r, 50)))
      writeFileSync(url, fixture("watched"))
      assert.strictEqual(yield* Effect.promise(() => reloaded), "swapped")
      yield* app.settle
      assert.strictEqual(label(app), "watched 0")
    }))

  it.effect("ignores temporary files and files gone before the reload", () =>
    Effect.gen(function*() {
      const url = writeFixture(fixture("before"))
      yield* mountHot(url)
      const heard: Array<string> = []
      let resolve!: () => void
      const reloaded = new Promise<void>((r) => resolve = r)
      yield* QtHot.watch([dir], {
        onReload: (file) => {
          heard.push(file)
          if (file === fileURLToPath(url)) resolve()
        }
      })
      yield* Effect.promise(() => new Promise((r) => setTimeout(r, 50)))
      // A tool's temporary copy, and a file deleted before the watcher settles.
      writeFileSync(new URL(".!123!Hot.ts", dir), fixture("temporary"))
      const gone = new URL(`Gone${++fixtures}.ts`, dir)
      writeFileSync(gone, fixture("gone"))
      rmSync(gone)
      writeFileSync(url, fixture("watched"))
      yield* Effect.promise(() => reloaded)
      // Past the debounce of anything else that changed.
      yield* Effect.promise(() => new Promise((r) => setTimeout(r, 150)))
      assert.deepStrictEqual(heard, [fileURLToPath(url)])
    }))
})

describe("removeChildren and unmounting", () => {
  it.effect("removes every child of a parent at once", () =>
    Effect.sync(() => {
      const host = QtHost.makeHost()
      const view = host.createElement("view", {}) as QWidget
      const labels = ["a", "b", "c"].map((text) => {
        const label = host.createElement("text", {})
        const slot = host.createText(text)
        host.insertBefore(label, slot, undefined)
        host.insertBefore(view, label, undefined)
        return { label: label as QLabel, slot }
      })
      assert.strictEqual(host.nextOf(labels[0]!.label), labels[1]!.label)
      host.removeChildren!(view, labels.map((l) => l.label))
      for (const { label } of labels) {
        assert.isUndefined(host.parentOf(label))
        assert.isFalse(label.isVisible())
      }
      // A text widget's text slots too.
      const { label, slot } = labels[0]!
      assert.strictEqual(label.text(), "a")
      host.removeChildren!(label, [slot])
      assert.strictEqual(label.text(), "")
      assert.isUndefined(host.parentOf(slot))
    }))

  it.effect("deletes a removed widget on the next turn of the event loop, not at commit", () =>
    Effect.gen(function*() {
      const freed: Array<object> = []
      const host = QtHost.makeHost({ onFree: (node) => freed.push(node) })
      const view = host.createElement("view", {}) as QWidget
      const button = host.createElement("button", {}) as QWidget
      host.insertBefore(view, button, undefined)
      const heard: Array<string> = []
      const dispatch = (name: string) => {
        heard.push(name)
        return true
      }
      host.setEvents!(button, { clicked: () => undefined }, dispatch as never, {})
      const click = () => (button as any).click()
      host.commit!()
      click()
      assert.deepStrictEqual(heard, ["clicked"])
      host.remove(button)
      host.commit!()
      assert.deepStrictEqual(freed, [button])
      // Qt reads a widget after its event's handler returns, as this does: a
      // widget deleted at commit crashes here.
      assert.isFalse(button.isVisible())
      // An event that still reaches the widget reaches no handler.
      click()
      assert.deepStrictEqual(heard, ["clicked"])
      // A parent of the test's own shows when the button is deleted.
      const holder = new QWidget()
      button.setParent(holder)
      assert.strictEqual(holder.children().length, 1)
      yield* Effect.promise(() => new Promise((r) => setTimeout(r, 10)))
      assert.strictEqual(holder.children().length, 0, "deleted once the event loop turned")
    }))

  it.effect("holds the container's last frame while a mount closes", () =>
    Effect.gen(function*() {
      const host = QtHost.makeHost()
      const root = new QWidget()
      host.unmounting!(root, [])
      assert.isFalse(root.updatesEnabled(), "painting paused")
      yield* Effect.promise(() => new Promise((r) => setTimeout(r, 10)))
      assert.isTrue(root.updatesEnabled(), "painting resumes once the teardown is done")
    }))
})
