---
title: "The NodeGui patch"
description: "What the patch adds to NodeGui 0.74.2, what an app loses without it, and how to use it in your own app."
---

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
