---
title: "Elements and styles"
description: "Build views from Qt widgets, lay them out with flexbox, and style them with Qt stylesheets."
sidebar:
  order: 1
---

A component's `view` receives an element builder `h` and the current Model, and returns a description of the element tree that `QtHost` creates and updates in Qt. Each tag maps to a Qt class — usually a widget (`h.view` is a `QWidget`, `h.text` is a `QLabel`, `h.button` is a `QPushButton`, while menu items like `h.action` map to `QAction`) — and you configure it by chaining `.style()`, `.on()`, props like `.enabled()`, and `.children()`.

```ts
view: (h, model) =>
  h.view.style({ flexDirection: "row", alignItems: "center", padding: 24 }).children(
    h.button.on("clicked", Msg.Decremented()).children("−"),
    h.text.style({ fontSize: 32, marginHorizontal: 16 }).children(String(model.count)),
    h.button.enabled(model.count > 0).on("clicked", Msg.Reset()).children("Reset")
  )
```

Clicking Reset sends `Msg.Reset()`, and on the next render `model.count > 0` decides whether that button is enabled.

What `.children()` accepts depends on the tag. Layout containers (`view`, `scrollView`, `group`, `tabs`, `tab`) accept elements, arrays, and `false`, `null`, or `undefined` (which render nothing, keeping conditional branches clean), but they don't accept plain strings — wrap text in `h.text.children("Ready")` rather than `h.view.children("Ready")`. Text-bearing tags (`text`, `button`, `checkbox`, `radio`, `action`) accept strings as their label, and leaf widgets like `image` and `input` only accept a `contextMenu` child.

## Core layout and display tags

These are the structural tags you'll reach for most often (see the [API reference](/effect-ui-qt/api/qt/) for the complete vocabulary):

| Tag | Qt widget | Common props |
| --- | --- | --- |
| `view` | `QWidget` with flexbox | |
| `scrollView` | `QScrollArea` | |
| `group` | `QGroupBox` | `.title()` |
| `tabs` | `QTabWidget` | `.selectedIndex()`, `change` event |
| `tab` | Page of `tabs` | `.title()` |
| `text` | `QLabel` | `.wordWrap()`, `.selectable()` |
| `image` | `QLabel` with a pixmap | `.src(path)` |

Form controls, item views, and desktop chrome each have their own guides: [Inputs](/effect-ui-qt/guides/inputs/), [Lists, tables, and trees](/effect-ui-qt/guides/data-views/), and [Menus, dialogs, and windows](/effect-ui-qt/guides/menus-and-windows/).

## How `.style()` splits layout and appearance

`.style()` drives two different systems under the hood. Layout keys — flex, alignment, position, size, margin, and padding — go to Yoga flexbox. Here, the outer `view` lays out a row where the sidebar has a fixed width of `260` and the main pane takes the remaining space:

```ts
h.view.style({ flexDirection: "row", flex: 1, padding: 16 }).children(
  h.view.style({ flex: 1, marginRight: 16 }).children(/* … */),
  h.view.style({ width: 260 }).children(/* … */)
)
```

A `view` defaults to `flexDirection: "column"`, and padding on a leaf widget like `button` is applied as its Qt content margins.

Visual keys — such as `color`, `fontWeight`, `backgroundColor`, and `borderRadius` — are compiled into the widget's inline Qt stylesheet instead:

```ts
h.text.style({
  color: Qt.palette("placeholder-text"),
  backgroundColor: Qt.palette("alternate-base"),
  fontWeight: "bold",
  borderRadius: 6,
  padding: 8
})
```

Removing a layout key resets it to its Yoga default; removing a visual key drops that inline declaration, letting Qt's default or any broader stylesheet take over. Use `Qt.palette(role)` when you want colors to follow light and dark desktop themes automatically.

:::caution[Box styles on native controls]
Setting box keys like `border` or `backgroundColor` on a native control (`button`, `checkbox`, `select`) switches Qt from the desktop's native widget painting to plain stylesheet drawing. Prefer styling containers around those controls, or use `Qt.palette(role)` so colors still match the active theme.
:::

## Common props

Any prop not handled specially forwards to the matching Qt setter — `.enabled(false)` calls `setEnabled(false)` — and throws if the widget has no matching setter. Four props have host-level behavior across elements:

| Prop | What it does |
| --- | --- |
| `.attr("id", "x")` | Sets `objectName` for stylesheet selectors and `#id` lookups in `QtTest` (throws if not letters, digits, `-`, or `_`) |
| `.attr(name, value)` | Sets a Qt dynamic property for stylesheet selectors |
| `.visible(false)` | Hides the widget and releases its space in the layout |
| `.key(k)` | Preserves widget identity across reorders (such as dynamic lists) |

## Child components

When a view is split into subcomponents, declare them in `children` using `Component.child` (from `effect/ui`) so Effect UI tracks their Models alongside the parent's:

```ts
const Showcase = Qt.component({
  name: "Showcase",
  model: ShowcaseModel,
  message: ShowcaseMessage,
  children: () => ({
    one: Component.child(Tally, { key: "one", props: { label: "one" } }),
    two: Component.child(Tally, { key: "two", props: { label: "two" } })
  })
}).make({
  // …
  view: (h, model) => h.view.children(model.tab === "one" ? h.children.one() : h.children.two())
})
```

A bound child keeps its Model even when the parent's `view` omits it, so switching tabs and coming back doesn't wipe its state. Its Qt widgets are recreated when it re-enters the view, though. If you also need to preserve widget-level state like scroll position, keep both children mounted and toggle `.visible(...)`:

```ts
view: (h, model) =>
  h.view.children(
    h.view.visible(model.tab === "one").children(h.children.one()),
    h.view.visible(model.tab === "two").children(h.children.two())
  )
```
