<p align="center"><img src="https://raw.githubusercontent.com/jpowersdev/effect-ui-qt/main/assets/icon.svg" width="72" height="72" alt=""></p>

<h1 align="center">effect-ui-qt</h1>

<p align="center">
  A desktop host for <a href="https://ui.effect.website/">Effect UI</a>: Linux, macOS and Windows apps.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@jpowersdev/effect-ui-qt"><img src="https://img.shields.io/npm/v/@jpowersdev/effect-ui-qt?color=000000" alt="npm"></a>
  <a href="https://github.com/jpowersdev/effect-ui-qt/actions/workflows/ci.yml"><img src="https://github.com/jpowersdev/effect-ui-qt/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://jpowersdev.github.io/effect-ui-qt/"><img src="https://img.shields.io/badge/docs-site-000000" alt="Docs"></a>
  <a href="https://github.com/jpowersdev/effect-ui-qt/blob/main/LICENSE"><img src="https://img.shields.io/github/license/jpowersdev/effect-ui-qt?color=000000" alt="MIT license"></a>
</p>

effect-ui-qt is a host for Effect UI that builds cross-platform desktop apps, next to your web
and mobile apps. It renders with Qt 6 through [NodeGui](https://nodegui.org/).

This is a community package. It isn't made or endorsed by the Effect team, and its logo is
only a nod to Effect's.

![The same checklist app on Linux, macOS and Windows](https://raw.githubusercontent.com/jpowersdev/effect-ui-qt/main/docs/three-desktops.png)

## Highlights

- **Linux, macOS and Windows from one codebase.** CI runs the
  [Effect Universe example](https://github.com/jpowersdev/effect-ui-qt/tree/main/examples/effect-universe) on all three, installed from the package as your app
  would be.
- **Logic shared with your other apps.** A component's Model and update can be written once
  and given a view per host. The [tasks example](https://github.com/jpowersdev/effect-ui-qt/tree/main/examples/tasks) shares its logic with a
  React Native app.
- **The desktop's own features.** Menu bars, context menus, file and message dialogs, tray
  icons, extra windows, shortcuts, the clipboard and drag and drop.
- **Tests two ways.** `QtPlay` drives a component on Effect UI's `TestHost` under plain
  `vitest`, with no Qt or `qode`. `QtTest` mounts it on real widgets offscreen, then clicks,
  types and picks as a user does.
- **Hot reload.** Edit a component while its window is open, and it keeps its state.

![The tasks example sharing one Effect UI Model and update between Qt desktop and React Native](https://raw.githubusercontent.com/jpowersdev/effect-ui-qt/main/docs/tasks-two-hosts.png)

## Quick start

With npm:

```sh
npm install @jpowersdev/effect-ui-qt effect @nodegui/nodegui
```

With pnpm, which runs dependencies' install scripts only when allowed (NodeGui's download Qt
and qode):

```sh
pnpm add --allow-build=@nodegui/nodegui --allow-build=@nodegui/qode @jpowersdev/effect-ui-qt effect @nodegui/nodegui
```

```ts
// main.mts
import { Qt, QtCommand, QtHost, QtSubscription } from "@jpowersdev/effect-ui-qt"
import { Effect, Schema } from "effect"
import { UiSchema } from "effect/ui"

const Msg = UiSchema.TaggedEnum({ Incremented: {}, Decremented: {}, Quit: {} })

const Counter = Qt.component({ name: "Counter", model: Schema.Finite, message: Msg }).make({
  init: () => 0,
  update: {
    Incremented: ($) => $.model + 1,
    Decremented: ($) => $.model - 1,
    Quit: ($) => $.run(QtCommand.quit())
  },
  subscriptions: () => [QtSubscription.shortcuts([{ keys: "Ctrl+Q", message: Msg.Quit() }])],
  view: (h, count) =>
    h.view.style({ flexDirection: "row", alignItems: "center", padding: 24 }).children(
      h.button.on("clicked", Msg.Decremented()).children("−"),
      h.text.style({ fontSize: 32, marginLeft: 16, marginRight: 16 }).children(String(count)),
      h.button.on("clicked", Msg.Incremented()).children("+")
    )
})

QtHost.run(Counter, {}, { window: { title: "Counter", width: 320, height: 140 } }).pipe(Effect.runFork)
```

```sh
npx qode main.mts
```

qode is NodeGui's build of Node 24 that runs Qt's event loop: start apps with it rather than
node. macOS and Windows need nothing else. Linux needs x86_64 and glibc 2.38 or later (Ubuntu
24.04, Debian 13, Fedora 39), and Debian and Ubuntu need a few system libraries. See
[Getting started](https://jpowersdev.github.io/effect-ui-qt/getting-started/).

## Documentation

- [Getting started](https://jpowersdev.github.io/effect-ui-qt/getting-started/)
- [Guides](https://jpowersdev.github.io/effect-ui-qt/guides/elements/): elements and styles, inputs, data views, menus and windows, keyboard and mouse,
  Commands and Subscriptions, testing, hot reload, Query and RouterStack, packaging, and [the NodeGui patch](https://jpowersdev.github.io/effect-ui-qt/guides/nodegui-patch/)
- [API reference](https://jpowersdev.github.io/effect-ui-qt/api/)
- [Examples](https://github.com/jpowersdev/effect-ui-qt/tree/main/examples)
- [Contributing](https://github.com/jpowersdev/effect-ui-qt/blob/main/CONTRIBUTING.md): working on this repository, and the NodeGui patch

## Status

**It works, and it's early.** Effect UI itself is still unstable, so a change there can force a
breaking change here. It needs `effect` 4.2 or later, which includes Effect UI as `effect/ui`.
CI runs the Effect Universe example on Linux, macOS (Apple silicon) and Windows (x64), and the full
test suite on Linux. An app gets stock NodeGui, which works with a few limits; this repository
develops against [a patched one](https://jpowersdev.github.io/effect-ui-qt/guides/nodegui-patch/).

## License

[MIT](https://github.com/jpowersdev/effect-ui-qt/blob/main/LICENSE)
