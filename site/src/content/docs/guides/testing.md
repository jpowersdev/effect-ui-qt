---
title: "Testing"
description: "Test component logic fast without Qt using QtPlay, or mount real Qt widgets offscreen with QtTest."
sidebar:
  order: 7
---

Most desktop tests don't need Qt at all. `@jpowersdev/effect-ui-qt/testing` gives you two complementary harnesses built for Vitest and `@effect/vitest`: **`QtPlay`** runs fast against Effect UI's headless `TestHost` under plain Node, and **`QtTest`** mounts real Qt widgets offscreen under `qode` when you want to verify layout, focus, or native Qt behavior.

| | `QtPlay` | `QtTest` |
| --- | --- | --- |
| Host | Effect UI's `TestHost` (no Qt) | Real Qt widgets, offscreen |
| Runner | Plain `vitest` (standard Node) | `qode` + `QT_QPA_PLATFORM=offscreen` |
| Element lookup | `Locator`s | Labels, `#id`s, or widgets |
| Dialogs | Answered via `TestQtHost` | Real dialogs, answered or canceled |
| Best for | Most component tests | Verifying real Qt widget behavior |

`@nodegui/nodegui` is loaded lazily only when `QtHost` or `QtTest` runs, so `QtPlay` tests run directly under plain `npx vitest` without a Qt runtime.

## QtPlay

Use `QtPlay` for the bulk of your test suite — state transitions, form validation, menus, shortcuts, and command flows. Each step settles the component automatically. Qt's own widget behavior isn't simulated (for example, pressing arrow keys won't move a `list`'s selection by itself): use steps like `pick` or `choose` to drive selection directly, or use `QtTest` when you need Qt's native widget behavior.

```ts
import { assert, it } from "@effect/vitest"
import { Locator, TestHost } from "effect/ui/testing"
import { Effect, Layer } from "effect"
import { QtPlay, TestQtEvents } from "@jpowersdev/effect-ui-qt/testing"

const layer = Layer.merge(TestHost.layer(), TestQtEvents.layer)

it.effect("adds a task from the field with Enter", () =>
  Effect.gen(function*() {
    const play = yield* QtPlay.make(Showcase, {})
    yield* play.type("Ship it", Locator.tag("input"))
    yield* play.pressEnter()
    yield* play.expect(Locator.text("4. Ship it")).toExist()
    yield* play.expect(Locator.tag("input")).toHaveValue("")
  }).pipe(Effect.provide(layer)))
```

`TestHost.layer()` supplies Effect UI's headless renderer, `TestQtEvents.layer` provides the desktop services (dialogs, clipboard, shortcuts, window events), and `Locator` queries identify which element to target. `QtPlay` adds Qt-specific steps (`pick`, `choose`, `slide`, `setDate`, `trigger`, `shortcut`, `drop`, `requestClose`, `resize`) and matchers (`toHaveValue`, `toBeChecked`, `toHaveSelectedIndex`, `toBeFocused`) on top of Effect UI's `Play`. Read the component's current Model with `play.root.model()`, and see the [`QtPlay` API reference](/effect-ui-qt/api/testing/qtplay/) for every step.

### Stubbing dialogs and window events

Because `QtPlay` runs without Qt, `TestQtEvents` stands in for the desktop:

```ts
const host = yield* TestQtEvents.TestQtHost
host.answerFileDialog(["/tmp/saved.json"])
yield* play.trigger("Save")
assert.isTrue(
  host.actions.some(
    (a) => a._tag === "FileDialog" && a.options.mode === "save"
  )
)
```

- `host.answerFileDialog(paths)` and `host.answerMessageBox(index)` queue one response per dialog. An unanswered file dialog is canceled, and an unanswered message box is closed.
- `host.actions` records every Command that reached the host (such as dialogs and `Quit`), except clipboard reads and writes.
- `host.clipboard` is a `Map` keyed by clipboard mode (`"clipboard"` or `"selection"`), so you can seed text before a paste or assert a copy with `host.clipboard.get("clipboard")`.
- `TestQtEvents.TestQtEvents` fires window events such as `requestClose`, `resize`, and `pressShortcut`.

## QtTest

Reach for `QtTest` when what matters is how Qt itself behaves — layout, focus, controlled fields reverting rejected edits, or real dialogs and menus:

```ts
import { assert, it } from "@effect/vitest"
import { Effect } from "effect"
import { QListWidget } from "@nodegui/nodegui"
import { QtTest } from "@jpowersdev/effect-ui-qt/testing"

it.effect("adds a note from the menu and selects it", () =>
  Effect.gen(function*() {
    const app = yield* QtTest.mount(Notes, {}, { width: 720, height: 480 })
    yield* app.trigger("Add Note")
    const list = app.find("#notes") as QListWidget
    assert.strictEqual(list.count(), 2)
    yield* app.pick(list, 0)
    assert.strictEqual(app.root.model()?.selected, 0)
  }))
```

Each step acts and then settles Effect, the renderer, and Qt's layout. If a change happens outside a step (such as a `Query` resolving asynchronously), call `yield* app.settle` before asserting. See the [`QtTest` API reference](/effect-ui-qt/api/testing/qttest/) for the full set of input, dialog, and inspection helpers (`find`, `texts()`, `widgets()`, `grab`).

:::note[Stock NodeGui vs. the NodeGui patch]
Installing from npm gives you stock NodeGui. On stock NodeGui, `click`, `type`, `pressEnter`, `choose`, `trigger`, and setter-based steps (`pick`, `pickNode`, `slide`, `setDate`) all work, while seven real-input steps throw: `doubleClick`, `rightClick`, `hover`, `wheel`, `drop`, `pressKey`, and `shortcut`.

To test those interactions with real `QTest` input, apply [the NodeGui patch](/effect-ui-qt/guides/nodegui-patch/) — or cover them in `QtPlay`.
:::

### Providing Layers

When a component depends on Effect services or `Query` layers (like `GetGreeting` below), provide those Layers around the whole test effect:

```ts
it.effect("shows the fetched greeting", () =>
  Effect.gen(function*() {
    const app = yield* QtTest.mount(Greeter, {})
    yield* app.settle
    assert.deepStrictEqual(app.texts(), ["Hello, Qt"])
  }).pipe(
    Effect.provide(
      GetGreeting.toLayer(({ name }) => Effect.succeed(`Hello, ${name}`))
    )
  ))
```

:::caution[Provide Layers around the whole test]
A Layer provided directly to `QtTest.mount` closes as soon as `mount` returns, before your test steps run.
:::

## Running QtTest under qode

`QtTest` suites load NodeGui and mount real widgets, so they need `qode` running a single worker (Qt allows one `QApplication` per process):

```ts
// vitest.config.ts
import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    pool: "forks",
    maxWorkers: 1,
    isolate: false,
    // NodeGui must load before Node enters its own event loop.
    execArgv: ["--require", "@nodegui/nodegui"],
    env: { QT_QPA_PLATFORM: "offscreen" }
  }
})
```

Because that config preloads `@nodegui/nodegui`, plain `npx vitest` under Node will fail on it. Either run your whole suite through `npx qode vitest.mjs`, or keep a separate config (such as `vitest.node.config.ts` targeting `*.play.test.ts`) to run `QtPlay` tests directly under plain Node.

Since `qode` runs Qt's event loop, the process doesn't exit on its own when Vitest finishes. Wrap the run in a small entrypoint that exits with Vitest's status:

```js
// vitest.mjs
import { startVitest } from "vitest/node"

const ctx = await startVitest("test", process.argv.slice(2), {
  run: true,
  watch: false
})
const failed =
  ctx === undefined ||
  ctx.state.getCountOfFailedTests() > 0 ||
  ctx.state.getUnhandledErrors().length > 0
await ctx?.close()
process.exit(failed ? 1 : 0)
```

```sh
npx qode vitest.mjs
```
