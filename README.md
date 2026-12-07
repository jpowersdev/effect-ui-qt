<p align="center"><img src="assets/icon.svg" width="72" height="72" alt=""></p>

<h1 align="center">effect-ui-qt</h1>

<p align="center">
  A desktop host for <a href="https://ui.effect.website/">Effect UI</a>: Linux, macOS and Windows apps.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@jpowersdev/effect-ui-qt"><img src="https://img.shields.io/npm/v/@jpowersdev/effect-ui-qt?color=000000" alt="npm"></a>
  <a href="https://github.com/jpowersdev/effect-ui-qt/actions/workflows/ci.yml"><img src="https://github.com/jpowersdev/effect-ui-qt/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/jpowersdev/effect-ui-qt?color=000000" alt="MIT license"></a>
</p>

effect-ui-qt is a host for Effect UI that builds cross-platform desktop apps, next to your web
and mobile apps. It renders with Qt 6 through [NodeGui](https://nodegui.org/).

This is a community package. It isn't made or endorsed by the Effect team, and its logo is
only a nod to Effect's.

![The same checklist app on Linux, macOS and Windows](docs/three-desktops.png)

## Highlights

- **Linux, macOS and Windows from one codebase.** CI runs the
  [checklist example](examples/desktop) on all three, installed from the package as your app
  would be.
- **Logic shared with your other apps.** A component's Model and update can be written once
  and given a view per host. The [tasks example](examples/tasks) shares its logic with a
  React Native app.
- **The desktop's own features.** Menu bars, context menus, file and message dialogs, tray
  icons, extra windows, shortcuts, the clipboard and drag and drop.
- **Tests two ways.** `QtPlay` drives a component on Effect UI's `TestHost`, with no Qt.
  `QtTest` mounts it on real widgets offscreen, then clicks, types and picks as a user does.
- **Hot reload.** Edit a component while its window is open, and it keeps its state.

## Status

**It works, and it's early.** Effect UI itself is still unstable, so a change there can force a
breaking change here.

- It needs `effect` 4.2 or later, which includes Effect UI as `effect/ui`.
- CI runs the checklist example on Linux, macOS (Apple silicon) and Windows (x64), and the full
  test suite on Linux. Day-to-day development happens on NixOS with KDE Plasma, so the other
  systems see less use.
- An app that installs the package gets stock NodeGui, which works with a few limits. This
  repository develops against a patched one: see [The NodeGui patch](#the-nodegui-patch).

## Quick start

```sh
npm install @jpowersdev/effect-ui-qt effect @nodegui/nodegui
```

```ts
// main.ts
import { Effect, Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Qt, QtCommand, QtHost, QtSubscription } from "@jpowersdev/effect-ui-qt"

const Msg = UiSchema.TaggedEnum({ Incremented: {}, Decremented: {}, Quit: {} })

const Counter = Qt.component({ name: "Counter", model: Schema.Number, message: Msg }).make({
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
npx qode main.ts
```

NodeGui's install downloads Qt and `qode` for your system. qode is NodeGui's build of Node 24
that runs Qt's event loop: start apps with it rather than node. It runs TypeScript directly.

### What each system needs

All of them need Node.js and npm for the install. Beyond that:

- **macOS:** nothing else. NodeGui downloads prebuilt binaries, so there's no separate Qt to
  install and nothing to compile. CI runs this on Apple silicon.
- **Windows:** nothing else, for the same reason. CI runs this on x64.
- **Debian or Ubuntu:** a few system libraries Qt loads:

  ```sh
  sudo apt install libopengl0 libegl1 libgl1 libxkbcommon0 libfontconfig1 libdbus-1-3
  ```

## Examples

| | |
| --- | --- |
| ![Notes](docs/notes-plasma.png) | ![Gallery](docs/gallery-plasma.png) |
| **[Notes](examples/notes)** (`pnpm notes`): menus, file dialogs, JSON on disk, drag and drop | **[Gallery](examples/gallery)** (`pnpm gallery`): tabs, radios, spin boxes, dates, tables, trees, pointer events |
| ![Showcase](docs/showcase-plasma.png) | ![Counter](docs/counter-plasma.png) |
| **[Showcase](examples/showcase)** (`pnpm showcase`): shortcuts, close veto, Commands, bound children, hot reload | **[Counter](examples/counter)** (`pnpm example`): a controlled field and the window title |

Two more: [checklist](examples/desktop), the app CI runs on all three systems, and
[tasks](examples/tasks), whose logic is shared with a React Native app. Each example's folder
has a README. The screenshots are from KDE Plasma. To run the examples, see
[Development](#development).

## Vocabulary

Each tag is a Qt widget. `h.<tag>` makes an element, and props, `.style({...})`,
`.on(event, message)` and `.children(...)` chain from it.

**Layout and text**

| Tag          | Widget                    | Children | Notes                                       |
| ------------ | ------------------------- | -------- | ------------------------------------------- |
| `view`       | `QWidget` + `FlexLayout`  | elements |                                             |
| `scrollView` | `QScrollArea`             | elements | `QtCommand.scrollTo` / `scrollBy`           |
| `group`      | `QGroupBox`               | elements | `.title()`; padding starts inside its frame |
| `tabs`       | `QTabWidget`              | `tab`s   | controlled `selectedIndex`, `change`        |
| `tab`        | a page of `tabs`          | elements | `.title()`                                  |
| `text`       | `QLabel`                  | text     | `.wordWrap()`, `.selectable()`              |
| `image`      | `QLabel` with a pixmap    |          | `.src(path)`                                |

**Inputs**: each has a controlled value that follows the Model. A single widget's only
children are a `contextMenu`, which replaces its own (a field's Cut, Copy and Paste).

| Tag         | Widget                          | Children | Controlled       | Events            |
| ----------- | ------------------------------- | -------- | ---------------- | ----------------- |
| `button`    | `QPushButton`                   | text     |                  | `clicked`         |
| `checkbox`  | `QCheckBox`                     | text     | `checked`        | `change`          |
| `radio`     | `QRadioButton`                  | text     | `checked`        | `change`          |
| `input`     | `QLineEdit`                     |          | `value`          | `input`, `enter`  |
| `textarea`  | `QPlainTextEdit`                |          | `value`          | `input`           |
| `select`    | `QComboBox`                     |          | `selectedIndex`  | `change`          |
| `slider`    | `QSlider`                       |          | `value`          | `change`          |
| `spinBox`   | `QSpinBox` / `QDoubleSpinBox`   |          | `value`          | `change`          |
| `dateInput` | `QDateEdit` (`"YYYY-MM-DD"`)    |          | `value`          | `change`          |
| `progress`  | `QProgressBar`                  |          | `value` (shown)  |                   |

A `spinBox` with `.decimals(n)` takes fractions; `.prefix`, `.suffix`, `.range` and `.step`
apply. A radio doesn't turn its siblings off by itself: the Model decides which is on.

**Data views**: built from props, so a long list is Qt's, not one widget per row.

| Tag     | Widget         | Data                         | Controlled             | Events                |
| ------- | -------------- | ---------------------------- | ---------------------- | --------------------- |
| `list`  | `QListWidget`  | `.items([...])`              | `selectedIndex`        | `change`, `activate`  |
| `table` | `QTableWidget` | `.columns([...]).rows([...])`| `selectedRow`          | `change`, `activate`  |
| `tree`  | `QTreeWidget`  | `.nodes([{ id, label, children }])` | `selectedId`    | `change`, `activate`  |

A tree keeps nodes expanded across changes by id.

**Menus and windows**: not laid out in their parent.

| Tag           | What                                                                      |
| ------------- | ------------------------------------------------------------------------- |
| `menuBar`     | The window's menu bar, from anywhere in its tree                          |
| `menu`        | A menu or submenu, `.title("&File")`                                      |
| `action`      | A menu entry: text children, `.shortcut("Ctrl+S")`, `.checkable()`, controlled `checked`, `triggered` |
| `separator`   | A line between entries                                                    |
| `contextMenu` | Opens on its parent's right-click; any widget takes one as a child         |
| `trayIcon`    | A system tray icon: `.icon(path)`, `.tooltip()`, a `menu` child, `activated` |
| `window`      | A separate window: `.title()`, `.size()`, `.modal()`, and `close` when the user closes it |

A `window` element shows while it's in the tree, so a dialog is a component the Model shows
and hides. Its `close` event keeps it open; the app removes it from the view. Without a
`close` handler, Qt hides it.

**Events every widget has**

- Focus and keys: `focus`, `blur`, `keydown`, and a controlled `focused`.
- Pointer: `mousedown`, `mouseup`, `click`, `doubleclick`, `mousemove`, `mouseenter`,
  `mouseleave` and `wheel`.
- Drops: `dragenter`, `dragleave` and `drop`, carrying local file paths and text.

A pointer event reaches the innermost element with a handler under the pointer. A widget that
handles the mouse itself, such as a button, keeps its presses. A `keydown` goes to the
innermost element with a handler, from the focused widget up, before the focused widget
handles the key; `preventDefault` stops that handling.

Controlled widgets follow the Model: a user edit the Model doesn't take is put back once its
event has run.

**Styles.** `.style({...})` is typed (`Qt.Style`). Layout keys (flex, alignment, position,
size, margin, padding) set Yoga directly. Everything else goes to the widget's Qt stylesheet.
Removing a key restores its default. Padding on a leaf widget becomes its content margins.
`Qt.palette("highlight")` and the other roles follow the system's colour scheme.
`.attr(name, value)` sets a Qt dynamic property for stylesheet selectors (`id` sets
`objectName`). `.visible(false)` hides a widget and frees its space. Any other prop calls the
matching Qt setter: `enabled` calls `setEnabled`.

## Commands and Subscriptions

- `QtCommand`: `focus`, `blur`, `measure`, `scrollTo`, `scrollBy` (through `Qt.ref`s),
  `writeClipboardText`, `readClipboardText` (clipboard or primary selection), `quit`, and
  dialogs: `openFile`, `openFiles`, `saveFile`, `chooseDirectory` (the desktop's own file
  dialog, such as KDE's on Plasma) and `messageBox` (reports the clicked button's label). A
  dialog opens over the window the user is in, a `window` element's or the main one.
  Interrupting a dialog's Command closes it.
- `QtSubscription`: `shortcuts` (Qt's `QShortcut`: `"Ctrl+S"`), `onCloseRequested` (return
  a message to keep the window open), `onKeyPress` (keys no widget consumed), `onResize`,
  `onActivationChange`.

Bound children (`children` on the component, placed with `h.children`) keep their Model while
the view leaves them out, as the showcase's tabs do. Their widgets are built again when
they're placed again. To keep the widgets too, keep the child placed in an element hidden
with `.visible(false)`.

## Hot reload

`QtHot.layer([dir])` watches files while the app runs. When a module changes, it re-imports
the module and hands its old and new component exports to Effect UI's swap hook. The window
then takes the new code and keeps each component's state. `pnpm showcase` runs with it, so try
editing `examples/showcase/Showcase.ts` while the window is open.

The app needs a restart when the swap declines: the state no longer fits (a changed Model
Schema, for example), or the changed module exports no components.

Only the changed module is re-imported. A module that imports it keeps the first exports,
which the swap updates in place for components. Other exports, such as Schemas, constants and
refs, aren't swapped: the new components use the new copies, and importers keep the first
ones. The watcher skips files whose names start with a dot, as editors' temporary files do.

## Testing (`@jpowersdev/effect-ui-qt/testing`)

- `QtPlay` acts as a user on `effect/ui`'s `TestHost`, with no Qt involved. Its steps are
  `click`, `type`, `fill`, `pressEnter`, `pressKey`, `shortcut`, `choose`, `slide`,
  `setDate`, `pick`, `activate`, `trigger` (menu actions), `drop`, `closeWindow`,
  `requestClose` and `resize`, plus `Play`'s own `fire` for any event. It adds the matchers
  `toHaveValue`, `toBeChecked`, `toHaveSelectedIndex` and `toBeFocused`.
- `TestQtEvents.layer` fakes the window's events and records what Commands asked of the host.
  `TestQtHost.answerFileDialog` and `answerMessageBox` say what the user picks in the next
  dialog.
- `QtTest.mount` mounts on real widgets in a window (offscreen in tests) and drives them with
  real input, through the NodeGui patch's `QWidget.simulate`: `click`, `doubleClick`,
  `rightClick`, `hover`, `wheel`, `drop`, `type`, `pressEnter`, `pressKey`, `shortcut` (through
  Qt's shortcut handling), and `choose` by keyboard. `trigger` triggers a real menu action,
  and `pick`, `pickNode`, `slide` and `setDate` set item views and inputs. It also answers or
  cancels real dialogs and closes real windows. On stock NodeGui, `click`, `type`,
  `pressEnter`, `choose` and `trigger` fall back to Qt's API or to raising the widget's
  signal, and the other input steps aren't available.

Provide an app's Layers (a Query's implementation, `RouterStack.layer`) around the whole test,
not to `mount` alone: a Layer provided to `mount` closes when `mount` returns.

Tests run with vitest under qode (`scripts/vitest.mjs`, `vitest.config.ts`). Two qode
specifics apply:
- A qode process never exits on its own, because it runs Qt's event loop.
- NodeGui only takes over the run loop if it loads before Node enters its own, so the
  config preloads it and `QtTest` also pumps Qt's events by hand.

## Query, RouterStack and tracing

- Effect UI's Query and RouterStack work on this host. `test/effect-ui.test.ts` loads a query
  and drives a screen stack on real widgets. RouterStack keeps covered screens mounted and
  leaves hiding them to the app: draw each screen in `s.el("view").prop("visible", !covered)`.
- `QT_HOST_TRACE=1` logs every structural call the renderer makes on the host.

## Development

The repository's dev setup is a Nix flake, for Linux (`x86_64-linux`) and macOS on Apple
silicon (`aarch64-darwin`).

### Setup

```sh
nix develop          # or direnv: `use flake`
pnpm install
pnpm build:addon     # compiles NodeGui's addon against nixpkgs' Qt 6
pnpm notes           # a small app: menus, file dialogs, JSON on disk, drag and drop
pnpm gallery         # tabs, groups, radios, spin boxes, dates, tables, trees, pointer events
pnpm showcase        # the basics, shortcuts, close veto, commands, bound children
pnpm example         # the small counter
pnpm tasks           # the Qt half of the tasks example
pnpm test            # vitest under qode: TestHost logic tests and offscreen Qt tests
```

The flake provides Node 24, pnpm, CMake, nixpkgs' Qt 6 (`qtbase` and `qtsvg`, plus `qtwayland`
on Linux) and `qode`, which it packages from NodeGui's release binary. On Linux it patches
qode with `autoPatchelf`. The macOS binary needs only system libraries, so it's used as it is.
NodeGui's install scripts are off (`pnpm-workspace.yaml`), so it downloads neither Qt nor qode.
`QT_PLUGIN_PATH` covers only plugins built against the shell's Qt. On Linux these include
Breeze and `plasma-integration`, so Plasma's style, colours and fonts apply. pnpm scripts run
qode through `$QODE`, because NodeGui's own `qode` wrapper in `node_modules/.bin` expects a
downloaded binary. `nix develop .#android`, for the Expo half of the tasks example, is
Linux-only.

### Setup on macOS without Nix

Without Nix, NodeGui's own scripts download Qt and qode, and the patched add-on is built
against that Qt. You need Node 24, pnpm, CMake (`brew install cmake`) and the Xcode command line
tools (`xcode-select --install`).

```sh
pnpm install
# NodeGui's install scripts are off, so run its downloads by hand:
node node_modules/@nodegui/nodegui/scripts/setupMiniQt.js     # Qt 6.10 into NodeGui's miniqt/
node -e 'require(require.resolve("@nodegui/qode/install.js", { paths: [require.resolve("@nodegui/nodegui")] }))'
export QT_INSTALL_DIR="$PWD/node_modules/@nodegui/nodegui/miniqt/6.10.2/macos"
export QODE="$PWD/node_modules/.bin/qode"
pnpm build:addon     # compiles the patched add-on against the downloaded Qt
pnpm gallery         # or any of the scripts in Setup
pnpm test
```

Both downloads are cached in `~/Library/Caches`, so a fresh `pnpm install` repeats them
quickly. Set `QT_INSTALL_DIR` and `QODE` in each new shell, or in an `.envrc`. The add-on links
to Qt's frameworks inside `node_modules`, so after deleting `node_modules` run all the steps
again. The Qt version in the path follows NodeGui's `config/qtConfig.js`, so update the path when
NodeGui moves to a new Qt.

### The NodeGui patch

`patches/@nodegui__nodegui.patch` (applied by pnpm on install, then built by
`pnpm build:addon`) adds bindings and fixes bugs in NodeGui 0.74.2:

- `QWidget.simulate(kind, options)` synthesizes input for tests: mouse and keyboard through
  Qt's `QTest` (so key presses reach Qt's shortcuts), and wheel, drag-and-drop, context-menu
  and enter/leave events, delivered to the widget under the point as the window would. The
  add-on now links Qt's Test module.
- `QPlainTextEdit.cursorPosition()` and `setCursorPosition()`, so a controlled `textarea`
  keeps the caret where it was when the Model rewrites the text.
- `QAction.trigger()`.
- Fixes: `QTabWidget.insertTab` and `addTab` dropped a label given alone, `removeTab` read the
  page after removing it, `QMenu.addMenu` couldn't take a `QMenu` and passed `undefined` as a
  title, `QMessageBox.setDefaultButton` passed the wrapper rather than its native object, and
  `QDialog` never forwarded `finished` or `rejected`.
- Fix: a tree, table or list item made in JavaScript was deleted when its wrapper was
  garbage-collected, even after a view or a parent item took it. The view deletes it too (on
  `clear()`, or when it's destroyed), so collecting the wrapper later crashed the process.
  Now the wrapper lets go of an item once Qt owns it.

The host doesn't depend on the patch. It detects the new bindings and keeps its workarounds
for the bugs, so the package works on stock NodeGui. Without the patch, an app loses:

- the caret position in a controlled `textarea`: it jumps to the start when the Model
  rewrites the text;
- memory for item wrappers: to avoid the crash above, the host keeps every `tree` and `table`
  item's JavaScript wrapper, so they're never collected. The items themselves are freed, but
  an app that rebuilds a large table often slowly grows;
- `QtTest`'s real input: `click`, `type`, `pressEnter`, `choose` and `trigger` fall back to
  Qt's API or the widget's signal, and `doubleClick`, `rightClick`, `hover`, `wheel`, `drop`,
  `pressKey` and `shortcut` throw, saying they need the patch.

To get the patch in your own app, copy `patches/@nodegui__nodegui.patch` into it, declare it
under `patchedDependencies`, and build NodeGui's add-on from source, since the prebuilt one
lacks the new bindings. The plan is to send the bindings and fixes upstream.

### Building

`pnpm build` compiles `src/` to `dist/`: JavaScript with declarations and source maps. The
package exports `dist/`, because Node won't strip types from `.ts` files under
`node_modules`. The repository's own examples and tests import `src/` directly and don't need
a build. `pnpm pack` makes the tarball, which holds `dist/`, `src/` (for the source maps),
the README and the license.

### CI

Two workflows run on every push and pull request:

- `ci.yml` works in the flake's dev shell. It builds NodeGui's add-on with the patch (cached
  between runs), then runs `pnpm check`, `pnpm build` and `pnpm test`, with Qt offscreen.
- `desktop.yml` packs the package and installs it into `examples/desktop` on Linux, macOS and
  Windows, with stock NodeGui from npm. It typechecks the app, runs its smoke test on real
  widgets, and keeps the screenshots as run artifacts.

### Releasing

A change to the package comes with a changeset: run `pnpm changeset`, pick the bump, and
describe the change for the changelog. On `main`, `.github/workflows/release.yml` gathers
pending changesets into a "Version Packages" pull request. Merging it publishes the new
version to npm from CI, through npm's trusted publishing (no npm token), then tags it and
creates the GitHub release.

### Host hooks

The host implements the optional `Renderer.Host` hooks the runtime uses:
- **`unmounting`** holds the window's last frame while a mount closes, instead of painting
  each widget's removal.
- **`hot`** turns on hot reload.
- **`removeChildren`** removes a parent's children in one pass.

The host uses `setEvents`, not the `events` hook. Its events already work the way `events`
expects: signals are wired once per widget, and an event resolves its handlers along the
path from its widget up. Switching is one function (`along` in `QtHost.ts`).

### Layout

- `src/Qt.ts`: the vocabulary, `Qt.Style`, `Qt.palette`, `Qt.Host`
- `src/QtHost.ts`: the `Renderer.Host`, window services, `QtHost.run` and `QtHost.layer`
- `src/QtCommand.ts`, `src/QtSubscription.ts`, `src/QtKeyboard.ts`, `src/QtHot.ts`
- `src/internal/kinds.ts`: what each tag is (widget, children, value, props, signals)
- `src/internal/pointer.ts`, `src/internal/dialogs.ts`: pointer and drop events, dialogs
- `src/internal/style.ts`: the style compiler (Yoga, stylesheet, content margins)
- `src/testing/`: `QtPlay`, `QtTest`, `TestQtEvents`
- `examples/`: `notes`, `gallery`, `showcase`, `counter`, `tasks` (Qt and React Native) and
  `desktop` (the checklist CI runs on three systems)
- `test/`: the test suite
- `flake.nix`: the dev shells and the `qode` package
- `tsconfig.build.json`: the `pnpm build` settings
- `.changeset/`, `.github/workflows/`: releases and CI
