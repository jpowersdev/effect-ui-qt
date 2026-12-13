---
title: "Testing"
description: "QtPlay tests a component's logic with no Qt. QtTest mounts it on real widgets offscreen."
sidebar:
  order: 7
---

|                  | `QtPlay`                         | `QtTest`                                   |
| ---------------- | -------------------------------- | ------------------------------------------ |
| Runs on          | Effect UI's `TestHost`, no Qt    | Real Qt widgets, offscreen                 |
| Runner           | Plain `vitest` (standard Node)   | `qode` + `QT_QPA_PLATFORM=offscreen`       |
| Finds elements   | `Locator`s                       | Labels, `#id`s or widgets                  |
| Dialogs          | Answered by `TestQtEvents`       | Real dialogs, answered or cancelled        |
| Use for          | Most tests                       | Checking what Qt actually does             |

Both run in vitest with `@effect/vitest`. All are in `@jpowersdev/effect-ui-qt/testing`. `@nodegui/nodegui` is loaded
lazily only when `QtHost` or `QtTest` runs, so `QtPlay` tests work out of the box with plain `npx vitest`.

## QtPlay

```ts
import { describe, it } from "@effect/vitest"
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

| Steps |  |
| --- | --- |
| Pointer | `click`, `drop` |
| Keys | `type`, `fill`, `pressEnter`, `pressKey`, `shortcut` |
| Inputs | `choose`, `slide`, `setDate`, `pick`, `activate` |
| Menus | `trigger("Save")` |
| Window | `requestClose`, `closeWindow`, `resize` |
| Anything else | `fire(locator, event, payload)` |

It adds the matchers `toHaveValue`, `toBeChecked`, `toHaveSelectedIndex` and `toBeFocused` to Effect UI's.
`play.root.model()` reads the Model.

### Dialogs and the window

```ts
const host = yield* TestQtEvents.TestQtHost
host.answerFileDialog(["/tmp/saved.json"])
yield* play.trigger("Save")
assert.isTrue(host.actions.some((a) => a._tag === "FileDialog" && a.options.mode === "save"))
```

- `answerFileDialog(paths)` and `answerMessageBox(index)` set what the next dialog returns.
- `actions` records every Command that reached the host: dialogs, clipboard writes, `Quit`.
- `TestQtEvents.TestQtEvents` fires window events: `requestClose()`, `resize`, `pressShortcut`.

## QtTest

```ts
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

| Steps |  |
| --- | --- |
| Pointer | `click`, `doubleClick`, `rightClick`, `hover`, `wheel`, `drop` |
| Keys | `type`, `pressEnter`, `pressKey`, `shortcut` |
| Inputs | `choose`, `slide`, `setDate`, `pick`, `pickNode` |
| Menus | `trigger("Save")` |
| Dialogs | `dialog()`, `answerMessageBox(i)`, `cancelDialog` |
| Window | `requestClose`, `resize`, `windows()` |
| Reading | `find`, `texts()`, `widgets()`, `window`, `grab` |

- Input is real: a key press goes through Qt, so shortcuts fire.
- `yield* app.settle` after a change made outside a step, such as a Query resolving.
- With stock NodeGui, only `click`, `type`, `pressEnter`, `choose` and `trigger` work. The other input steps
  need [the NodeGui patch](https://github.com/jpowersdev/effect-ui-qt/blob/main/CONTRIBUTING.md#the-nodegui-patch).

### Layers

```ts
it.effect("shows the fetched greeting", () =>
  Effect.gen(function*() {
    const app = yield* QtTest.mount(Greeter, {})
    yield* app.settle
    assert.deepStrictEqual(app.texts(), ["Hello, Qt"])
  }).pipe(Effect.provide(GetGreeting.toLayer(({ name }) => Effect.succeed(`Hello, ${name}`)))))
```

Provide an app's Layers around the whole test, not to `mount`: a Layer given to `mount` closes when `mount`
returns.

## Running QtTest under qode

`QtPlay` tests run directly under plain Node with `npx vitest` and need no extra Vitest config. Only `QtTest` tests
(which load NodeGui and mount real widgets) need qode, one worker at a time, since Qt allows one application per
process.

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

```js
// vitest.mjs: a qode process never exits on its own, so exit when the run ends.
import { startVitest } from "vitest/node"

const ctx = await startVitest("test", process.argv.slice(2), { run: true, watch: false })
const failed = ctx === undefined || ctx.state.getCountOfFailedTests() > 0
await ctx?.close()
process.exit(failed ? 1 : 0)
```

```sh
npx qode vitest.mjs
```
