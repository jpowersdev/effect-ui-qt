<img src="assets/icon.svg" width="64" height="64" alt="">

# effect-ui-qt

A Qt 6 host for [Effect UI](https://ui.effect.website/) on Linux desktops, built on
[NodeGui](https://nodegui.org/) (Qt Widgets with Yoga flexbox, run by NodeGui's Node fork, qode).
Planned to be published as `@jpowersdev/effect-ui-qt`.

**Status: experimental.** It follows `@effect/ui-opentui`'s layout: a vocabulary, a host, Commands,
Subscriptions and a testing entry point.

![The notes example on KDE Plasma](docs/notes-plasma.png)

## Setup (NixOS)

```sh
nix develop          # or direnv: `use flake`
pnpm install
pnpm build:addon     # compiles NodeGui's addon against nixpkgs' Qt 6
pnpm notes           # a small app: menus, file dialogs, JSON on disk, drag and drop
pnpm gallery         # tabs, groups, radios, spin boxes, dates, tables, trees, pointer events
pnpm showcase        # the basics, shortcuts, close veto, commands, kept tabs
pnpm example         # the small counter
pnpm test            # vitest under qode: TestHost logic tests and offscreen Qt tests
```

The flake provides Node 24, pnpm, CMake, nixpkgs' Qt 6 (`qtbase`, `qtsvg`, `qtwayland`) and
`qode`, which it packages from NodeGui's release binary and patches with `autoPatchelf`.
NodeGui's install scripts are off (`pnpm-workspace.yaml`), so it downloads neither Qt nor qode.
`QT_PLUGIN_PATH` covers only plugins built against the shell's Qt, including Breeze and
`plasma-integration`, so Plasma's style, colours and fonts apply. pnpm scripts run qode through
`$QODE`, because NodeGui's own `qode` wrapper in `node_modules/.bin` expects a downloaded binary.

## Vocabulary

```ts
import { Qt, QtCommand, QtHost, QtSubscription } from "@jpowersdev/effect-ui-qt"

const Counter = Qt.component({ name: "Counter", model, message }).make({
  init: () => ({ count: 0, name: "" }),
  update: { /* … */ },
  subscriptions: () => [QtSubscription.shortcuts([{ keys: "Ctrl+Q", message: Msg.Quit() }])],
  view: (h, model) =>
    h.view.style({ flexDirection: "column", padding: 24 }).children(
      h.text.children(String(model.count)),
      h.button.on("clicked", Msg.Increment()).children("+"),
      h.input.value(model.name).on("input", ({ value }) => Msg.UpdatedName({ value }))
    )
})

QtHost.run(Counter, {}, { window: { title: "Counter" } }).pipe(Effect.runFork)
```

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

Every widget also has `focus`, `blur` and `keydown`, and controlled `focused`, and the
pointer events `mousedown`, `mouseup`, `click`, `doubleclick`, `mousemove`, `mouseenter`,
`mouseleave`, `wheel`, and the drop events `dragenter`, `dragleave` and `drop` (local file
paths and text). A pointer event reaches the innermost element with a handler under the
pointer; a widget that handles the mouse itself, such as a button, keeps its presses. A `keydown` goes
to the innermost element with a handler, from the focused widget up, before the focused widget
handles the key. `preventDefault` stops that handling. Controlled widgets follow the Model: a
user edit the Model doesn't take is put back once its event has run.

**Styles.** `.style({...})` is typed (`Qt.Style`). Layout keys (flex, alignment, position,
size, margin, padding) set Yoga directly. Everything else goes to the widget's Qt stylesheet.
Removing a key restores its default. Padding on a leaf widget becomes its content margins.
`Qt.palette("highlight")` and the other roles follow the Plasma colour scheme.
`.attr(name, value)` sets a Qt dynamic property for stylesheet selectors (`id` sets
`objectName`). `.visible(false)` hides a widget and frees its space. Any other prop calls the
matching Qt setter: `enabled` calls `setEnabled`.

## Commands and Subscriptions

- `QtCommand`: `focus`, `blur`, `measure`, `scrollTo`, `scrollBy` (through `Qt.ref`s),
  `writeClipboardText`, `readClipboardText` (clipboard or primary selection), `quit`, and
  dialogs: `openFile`, `openFiles`, `saveFile`, `chooseDirectory` (KDE's file dialog on
  Plasma) and `messageBox` (reports the clicked button's label). A dialog opens over the
  window the user is in, a `window` element's or the main one. Interrupting a dialog's
  Command closes it.
- `QtSubscription`: `shortcuts` (Qt's `QShortcut`: `"Ctrl+S"`), `onCloseRequested` (return
  a message to keep the window open), `onKeyPress` (keys no widget consumed), `onResize`,
  `onActivationChange`.
- `h.keepAlive` works: the host provides `createContainer`, so a kept child's widgets and
  state survive while it's hidden.

## Hot reload

`QtHot.layer([dir])` watches files while the app runs. When a module changes, it re-imports
the module and hands the old and new exports to Effect UI's swap hook. The window then takes
the new code and keeps each component's state. `pnpm showcase` runs with it, so try editing
`examples/showcase/Showcase.ts` while the window is open. The swap declines when the state no
longer fits (for example, a changed Model Schema), or when the changed module exports no
components; then the app needs a restart. Only the changed module is re-imported: a module
that imports it keeps the first exports, which the swap updates in place for components.

## Host hooks

The host implements the optional `Renderer.Host` hooks the runtime uses:
- **`createContainer`** for keep-alive.
- **`unmounting`** holds the window's last frame while a mount closes, instead of painting
  each widget's removal.
- **`hot`** turns on hot reload.
- **`removeChildren`** removes a parent's children in one pass. The current runtime doesn't
  call it yet.

`events` isn't implemented. The runtime calls only `events.listen`, never `events.connect`,
so a host can't yet rely on it in place of `setEvents`. Events already work the way `connect`
expects: signals are wired once per widget, and an event resolves its handlers along the
path from its widget up. Switching is one function (`along` in `QtHost.ts`).

## Testing (`@jpowersdev/effect-ui-qt/testing`)

- `QtPlay` acts as a user on `@effect/ui`'s `TestHost`, with no Qt involved. Its steps are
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

## Notes

- `QT_HOST_TRACE=1` logs every structural call the renderer makes on the host.
- Effect UI's Query and RouterStack work on this host. `test/effect-ui.test.ts` loads a query
  and drives a screen stack on real widgets.

## The NodeGui patch

`patches/@nodegui__nodegui.patch` (applied by pnpm on install, then built by
`pnpm build:addon`) adds two bindings and fixes six bugs in NodeGui 0.74.2:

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

The host doesn't depend on the patch. It detects the new bindings and keeps its workarounds
for the bugs, so the package works on stock NodeGui, minus the textarea cursor and
`QtTest`'s real input.

## Layout

- `src/Qt.ts`: the vocabulary, `Qt.Style`, `Qt.palette`, `Qt.Host`
- `src/QtHost.ts`: the `Renderer.Host`, window services, `QtHost.run` and `QtHost.layer`
- `src/QtCommand.ts`, `src/QtSubscription.ts`, `src/QtKeyboard.ts`, `src/QtHot.ts`
- `src/internal/kinds.ts`: what each tag is (widget, children, value, props, signals)
- `src/internal/pointer.ts`, `src/internal/dialogs.ts`: pointer and drop events, dialogs
- `src/internal/style.ts`: the style compiler (Yoga, stylesheet, content margins)
- `src/testing/`: `QtPlay`, `QtTest`, `TestQtEvents`
- `examples/notes`, `examples/gallery`, `examples/showcase`, `examples/counter`, `test/`
- `flake.nix`: the dev shell and the patched `qode`
