---
title: "The NodeGui patch"
description: "What effect-ui-qt's optional NodeGui patch fixes, what changes on stock NodeGui, and how to opt in."
sidebar:
  order: 11
---

`effect-ui-qt` works out of the box on stock `@nodegui/nodegui` — you don't need to compile anything to build or run an app. That said, NodeGui 0.74.2 has a few layout, memory, and testing quirks that this repository fixes in [`patches/@nodegui__nodegui.patch`](https://github.com/jpowersdev/effect-ui-qt/blob/main/patches/%40nodegui__nodegui.patch).

The host detects the patch automatically at runtime. The long-term plan is to upstream these fixes to NodeGui; until then, you can decide whether stock NodeGui is enough or whether you want to opt into the patch.

## What changes without the patch

On stock NodeGui, your app still runs, but you'll run into a few rough edges:

- **Layout flicker on screen changes**: Stock `FlexLayout` defers layout by a 10ms timer per nesting level, so Qt can paint newly mounted widgets at their default position for a few frames before they snap into place. The patch lays out synchronously.
- **Word-wrapped text height**: Stock `FlexLayout` measures wrapped labels by size hint alone rather than width-for-height, leaving extra vertical space around wrapped (and especially selectable) `text` elements.
- **Dynamic widget resizing**: Yoga caches a widget's first measured size in stock NodeGui, so a label whose text changes can stay too wide or too narrow until something else triggers a relayout.
- **Scrollbar refit**: Showing or hiding a `scrollView` scrollbar resizes the viewport without notifying the scroll area, leaving content a scrollbar's width too wide until the next layout pass.
- **Controlled `textarea` caret**: Rewriting text in a controlled `textarea` jumps the caret back to the start without the patched `cursorPosition()` / `setCursorPosition()` bindings.
- **Tree and table item memory**: To avoid a NodeGui wrapper-GC crash on `tree` and `table` items, the host retains item wrappers on stock NodeGui.
- **`QtTest` real input**: On stock NodeGui, `click`, `type`, `pressEnter`, `choose`, `trigger`, and setter-based steps (`pick`, `pickNode`, `slide`, `setDate`) work, while `doubleClick`, `rightClick`, `hover`, `wheel`, `drop`, `pressKey`, and `shortcut` throw (see [Testing](/effect-ui-qt/guides/testing/#qttest)).

The patch also fixes a handful of smaller NodeGui bugs (`QTabWidget.insertTab`/`addTab`/`removeTab`, `QMenu.addMenu`, `QMessageBox.setDefaultButton`, and `QDialog`'s `finished`/`rejected` signals).

## Using the patch in your app

To opt in, copy [`patches/@nodegui__nodegui.patch`](https://github.com/jpowersdev/effect-ui-qt/blob/main/patches/%40nodegui__nodegui.patch) into your repository, wire it up with pnpm's `patchedDependencies` (or `patch-package`), and compile NodeGui's native add-on from source with CMake and a C++ toolchain.

```json
// package.json (pnpm)
{
  "pnpm": {
    "patchedDependencies": {
      "@nodegui/nodegui@0.74.2": "patches/@nodegui__nodegui.patch"
    }
  }
}
```

See [`CONTRIBUTING.md`](https://github.com/jpowersdev/effect-ui-qt/blob/main/CONTRIBUTING.md#the-nodegui-patch) and [`scripts/build-addon.mjs`](https://github.com/jpowersdev/effect-ui-qt/blob/main/scripts/build-addon.mjs) for the exact build steps against Nix or NodeGui's downloaded Qt.
