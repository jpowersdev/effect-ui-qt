# Contributing

How to work on effect-ui-qt itself. To use the package in an app, see the
[docs site](https://jpowersdev.github.io/effect-ui-qt/).

## Setup

### With Nix (Linux and macOS)

The flake supports `x86_64-linux` and `aarch64-darwin`.

```sh
nix develop          # or direnv: `use flake`
pnpm install
pnpm build:addon     # compiles NodeGui's add-on, with the patch, against the shell's Qt
pnpm test
```

The shell provides:

- Node 24, pnpm and CMake.
- nixpkgs' Qt 6: `qtbase` and `qtsvg`, and on Linux `qtwayland`, Breeze and `plasma-integration`.
- `qode`, packaged from NodeGui's release binary. It's patched with `autoPatchelf` on Linux and used as is on macOS.
- `$QODE`, which the pnpm scripts run.

A few things to know:

- NodeGui's install scripts are off (`pnpm-workspace.yaml`), so they download neither Qt nor qode.
- NodeGui's own `node_modules/.bin/qode` wrapper expects a downloaded binary, so use `$QODE`.
- `nix develop .#android`, for the Expo half of the tasks example, is Linux-only.

### On macOS without Nix

NodeGui's own scripts download Qt and qode, and the add-on is built against that Qt. You need Node 24, pnpm,
CMake (`brew install cmake`) and the Xcode command line tools (`xcode-select --install`).

```sh
pnpm install
# NodeGui's install scripts are off, so run its downloads by hand:
node node_modules/@nodegui/nodegui/scripts/setupMiniQt.js     # Qt 6.10 into NodeGui's miniqt/
node -e 'require(require.resolve("@nodegui/qode/install.js", { paths: [require.resolve("@nodegui/nodegui")] }))'
export QT_INSTALL_DIR="$PWD/node_modules/@nodegui/nodegui/miniqt/6.10.2/macos"
export QODE="$PWD/node_modules/.bin/qode"
pnpm build:addon
pnpm test
```

- Set `QT_INSTALL_DIR` and `QODE` in each new shell, or in an `.envrc`.
- Both downloads are cached in `~/Library/Caches`, so repeating them is quick.
- The add-on links to Qt inside `node_modules`. After deleting `node_modules`, run every step again.
- The Qt version in the path follows NodeGui's `config/qtConfig.js`.

## Scripts

| Script                | What it does                                                |
| --------------------- | ----------------------------------------------------------- |
| `pnpm notes`          | The notes example: menus, file dialogs, drag and drop       |
| `pnpm gallery`        | Tabs, radios, spin boxes, dates, tables, trees, pointer     |
| `pnpm showcase`       | Shortcuts, close veto, Commands, bound children, hot reload |
| `pnpm example`        | The counter                                                 |
| `pnpm tasks`          | The Qt half of the tasks example                            |
| `pnpm test [files]`   | vitest under qode, with Qt offscreen                        |
| `pnpm check`          | Typecheck, with tsrs                                        |
| `pnpm lint`           | oxlint, with every Effect language service rule, and dprint |
| `pnpm lint-fix`       | Apply oxlint's fixes, and format with dprint                |
| `pnpm build`          | Compile `src/` to `dist/`                                   |
| `pnpm jsdocs --check` | Check the public JSDoc                                      |

## The NodeGui patch

`patches/@nodegui__nodegui.patch` is applied by pnpm on install and built by `pnpm build:addon`. It changes
NodeGui 0.74.2:

| Change                                                    | Why                                                                                                                                                                                                                                                               |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `QWidget.simulate(kind, options)`                         | Real input for `QtTest`: mouse and keys through `QTest` (so shortcuts fire), wheel, drag and drop, context menus, enter and leave. Links Qt's Test module.                                                                                                        |
| `QPlainTextEdit.cursorPosition()` / `setCursorPosition()` | A controlled `textarea` keeps its caret when the Model rewrites the text.                                                                                                                                                                                         |
| `QAction.trigger()`                                       | `QtTest.trigger`.                                                                                                                                                                                                                                                 |
| Item ownership                                            | Collecting an item's wrapper deleted the item even after a view owned it, so the view's own delete crashed.                                                                                                                                                       |
| Bug fixes                                                 | `QTabWidget.insertTab`/`addTab`/`removeTab`, `QMenu.addMenu`, `QMessageBox.setDefaultButton`, and `QDialog`'s `finished` and `rejected`.                                                                                                                          |
| `FlexLayout` lays out at once                             | Stock `FlexLayout::setGeometry` defers its layout to a 10ms timer, so each level of nesting lands a tick after its parent and Qt paints the steps in between: new widgets at their default place, then moved. Every screen change flickered.                      |
| Wrapped text measured at its width                        | `FlexLayout` measured every widget by its size hint alone, so a word-wrapped label guessed where it would wrap and came out too tall (a selectable one more so), with the extra showing as space around it. It now asks the label's height for the width it gets. |
| Measured again when content changes                       | Yoga kept each widget's first measured size, since nothing marked its node dirty: a label whose text changed kept the old text's size. `FlexLayout::invalidate` now marks its measured children dirty and passes the change up.                                   |
| A scroll area hears its viewport resize                   | A scrollbar showing or hiding resizes the viewport but not the scroll area, so the host, listening to the area, never refit the content, which stayed a scrollbar too wide. `NScrollArea` now passes the viewport's resize on as its own `Resize`.                |

The host detects the patch and works without it. On stock NodeGui, an app loses:

- the caret position in a controlled `textarea`, which jumps to the start;
- memory for item wrappers: the host keeps every `tree` and `table` item's wrapper to avoid the crash;
- flicker-free updates: each change paints widgets out of place for a few frames while nested layouts catch up;
- tight wrapped text: a word-wrapped label is as tall as a guess at its width, often taller than its text, more so when selectable;
- sizes that follow content: a widget keeps the size of what it first showed, so a label whose text changes is too wide or too narrow for the new text;
- a refit when a scrollbar comes or goes: content stays as wide as the viewport was, a scrollbar too wide and cut off at the right, until something else updates it;
- most of `QtTest`'s real input. `click`, `type`, `pressEnter`, `choose` and `trigger` fall back to Qt's API,
  and the other input steps throw.

To use the patch in an app, copy the patch file into it, list it under `patchedDependencies`, and build NodeGui's
add-on from source. The plan is to send it upstream.

## Source layout

| Path                                                                 | What                                                                  |
| -------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `src/Qt.ts`                                                          | The vocabulary, `Qt.Style`, `Qt.palette`, `Qt.Host`                   |
| `src/QtHost.ts`                                                      | The `Renderer.Host`, window services, `QtHost.run` and `QtHost.layer` |
| `src/QtCommand.ts`, `QtSubscription.ts`, `QtKeyboard.ts`, `QtHot.ts` | Commands, Subscriptions, key names, hot reload                        |
| `src/internal/kinds.ts`                                              | What each tag is: widget, children, value, props, signals             |
| `src/internal/pointer.ts`, `dialogs.ts`, `style.ts`                  | Pointer and drop events, dialogs, the style compiler                  |
| `src/testing/`                                                       | `QtPlay`, `QtTest`, `TestQtEvents`                                    |
| `examples/`                                                          | The example apps                                                      |
| `test/`                                                              | The test suite                                                        |
| `site/`                                                              | The docs site                                                         |
| `flake.nix`                                                          | Dev shells and the `qode` package                                     |

The host implements these optional `Renderer.Host` hooks:

- `visible` hides non-displayed subtrees and inactive tab pages from global key and shortcut subscriptions.
- `unmounting` holds the window's last frame while a mount closes.
- `hot` turns on hot reload.
- `removeChildren` removes a parent's children in one pass.

It uses `setEvents`, not the `events` hook: signals are wired once per widget, and an event resolves its handlers
from its widget up (`along` in `QtHost.ts`).

`QT_HOST_TRACE=1` logs every structural call the renderer makes on the host.

## Tests

Tests run with vitest under qode (`scripts/vitest.mjs`, `vitest.config.ts`).

- A qode process never exits on its own, because it runs Qt's event loop. The script ends it when the run ends.
- NodeGui only takes over the run loop if it loads before Node enters its own, so the config preloads it and
  `QtTest` also pumps Qt's events by hand.

## Documentation

- Public API JSDoc follows Effect's guidance in `.agents/skills/jsdocs`: a description, then **When to use**,
  **Details** and **Gotchas** where they apply, titled examples, and `@see`, `@stability`, `@category`, `@since`.
- `pnpm jsdocs --check` checks it with Effect's checker (copied into `scripts/jsdocs`) and writes the API model
  to `.data/jsdocs.json`.
- Examples in a `ts import.meta.vitest` fence run in `pnpm test` through `@effect/doctest`. Examples that open a
  window stay plain `ts`.

The site is [Astro Starlight](https://starlight.astro.build/) in `site/`. Guides are Markdown in
`site/src/content/docs`; the API pages are generated from `.data/jsdocs.json` by `site/scripts/api.ts`.

```sh
pnpm jsdocs
cd site && pnpm install --ignore-workspace && pnpm dev
```

## CI and releases

- `ci.yml` runs in the flake's shell: builds the patched add-on (cached), then `pnpm check`, `pnpm lint`,
  `pnpm jsdocs --check`, `pnpm build` and `pnpm test`.
- `desktop.yml` packs the package and installs it into `examples/desktop` on Linux, macOS and Windows with stock
  NodeGui, then typechecks and smoke-tests it on real widgets.
- `site.yml` builds the site on pull requests and deploys it to GitHub Pages from `main`.

A change to the package comes with a changeset (`pnpm changeset`). On `main`, `release.yml` collects them into a
"Version Packages" pull request. Merging it publishes to npm through trusted publishing, tags the release and
creates the GitHub release.

`pnpm build` compiles `src/` to `dist/`, which the package exports, because Node won't strip types under
`node_modules`. The tarball holds `dist/`, `src/` (for source maps), the README and the license.
