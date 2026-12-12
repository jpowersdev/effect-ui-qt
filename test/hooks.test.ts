// The optional Renderer.Host hooks: hot, removeChildren, unmounting.
import { assert, describe, it } from "@effect/vitest"
import { QLabel, QWidget } from "@nodegui/nodegui"
import { Array as Arr, Deferred, Effect, Formatter, type Scope } from "effect"
// oxlint-disable-next-line effecttsgo/node-builtin-import -- test fixtures on disk; effect's FileSystem and Path need @effect/platform-node, which this package doesn't depend on
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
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
export const LABELS = [${Formatter.formatJson(label)}]
export const Hot = Qt.component({ name: "Hot", model: ${model}, message: Msg }).make({
  init: () => 0 as any,
  update: { Clicked: ($) => ($.model as number) + 1 },
  view: (h, count) =>
    h.view.style({ flexDirection: "column" }).children(
      h.button.on("clicked", Msg.Clicked()).children("click"),
      h.text.attr("id", "label").children(${Formatter.formatJson(label)} + " " + String(count))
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
      const outcome = yield* Effect.promise(() => QtHot.reload(url))
      assert.strictEqual(outcome, "swapped")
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
      const outcome = yield* Effect.promise(() => QtHot.reload(url))
      assert.strictEqual(outcome, "restart")
    }))

  it.effect("asks for a restart when the state no longer fits", () =>
    Effect.gen(function*() {
      const url = writeFixture(fixture("before"))
      const app = yield* mountHot(url)
      writeFileSync(url, fixture("after", "Schema.String"))
      const outcome = yield* Effect.promise(() => QtHot.reload(url))
      assert.strictEqual(outcome, "restart")
      yield* app.settle
      assert.strictEqual(label(app), "before 0", "the running code is kept")
    }))

  // Real time: the watcher hears the file system, and debounces.
  it.live("watches a directory and reloads what changes", () =>
    Effect.gen(function*() {
      const url = writeFixture(fixture("before"))
      const app = yield* mountHot(url)
      const reloaded = yield* Deferred.make<QtHot.Outcome>()
      yield* QtHot.watch([dir], {
        onReload: (_file, outcome) => Deferred.doneUnsafe(reloaded, Effect.succeed(outcome))
      })
      yield* Effect.sleep("50 millis")
      writeFileSync(url, fixture("watched"))
      const outcome = yield* Deferred.await(reloaded)
      assert.strictEqual(outcome, "swapped")
      yield* app.settle
      assert.strictEqual(label(app), "watched 0")
    }))

  it.live("ignores temporary files and files gone before the reload", () =>
    Effect.gen(function*() {
      const url = writeFixture(fixture("before"))
      yield* mountHot(url)
      const heard: Array<string> = []
      const reloaded = yield* Deferred.make<void>()
      yield* QtHot.watch([dir], {
        onReload: (file) => {
          heard.push(file)
          if (file === fileURLToPath(url)) Deferred.doneUnsafe(reloaded, Effect.void)
        }
      })
      yield* Effect.sleep("50 millis")
      // A tool's temporary copy, and a file deleted before the watcher settles.
      writeFileSync(new URL(".!123!Hot.ts", dir), fixture("temporary"))
      const gone = new URL(`Gone${++fixtures}.ts`, dir)
      writeFileSync(gone, fixture("gone"))
      rmSync(gone)
      writeFileSync(url, fixture("watched"))
      yield* Deferred.await(reloaded)
      // Past the debounce of anything else that changed.
      yield* Effect.sleep("150 millis")
      assert.deepStrictEqual(heard, [fileURLToPath(url)])
    }))
})

describe("removeChildren and unmounting", () => {
  it.effect("removes every child of a parent at once", () =>
    Effect.sync(() => {
      const host = QtHost.makeHost()
      const view = host.createElement("view", {}) as QWidget
      const labels = Arr.map(["a", "b", "c"], (text) => {
        const label = host.createElement("text", {})
        const slot = host.createText(text)
        host.insertBefore(label, slot, undefined)
        host.insertBefore(view, label, undefined)
        return { label: label as QLabel, slot }
      })
      assert.strictEqual(host.nextOf(labels[0]!.label), labels[1]!.label)
      host.removeChildren!(view, Arr.map(labels, (l) => l.label))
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

  it.effect("leaves a removed widget alive at commit, with its handlers gone", () =>
    Effect.sync(() => {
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
    }))

  it.live("holds the container's last frame while a mount closes", () =>
    Effect.gen(function*() {
      const host = QtHost.makeHost()
      const root = new QWidget()
      host.unmounting!(root, [])
      assert.isFalse(root.updatesEnabled(), "painting paused")
      yield* Effect.sleep("10 millis")
      assert.isTrue(root.updatesEnabled(), "painting resumes once the teardown is done")
    }))
})
