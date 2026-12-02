// The optional Renderer.Host hooks: hot, removeChildren, unmounting.
import { assert, describe, it } from "@effect/vitest"
import { QLabel, QWidget } from "@nodegui/nodegui"
import { Effect, type Scope } from "effect"
import { mkdirSync, writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { QtHost, QtHot } from "../src/index.ts"
import { QtTest } from "../src/testing/index.ts"

// A component module the tests rewrite. `label` goes in its view; `model`
// is its Model Schema's source.
const dir = new URL("./.hot/", import.meta.url)
mkdirSync(dir, { recursive: true })
let fixtures = 0
const fixture = (label: string, model = "Schema.Number") => `
import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { Qt } from "../../src/index.ts"
const Msg = UiSchema.TaggedEnum({ Clicked: {} })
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
