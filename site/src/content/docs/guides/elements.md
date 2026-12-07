---
title: "Elements and styles"
description: "Build a view from Qt widgets, lay it out with flexbox, and style it."
sidebar:
  order: 1
---

```ts
view: (h, model) =>
  h.view.style({ flexDirection: "row", alignItems: "center", padding: 24 }).children(
    h.button.on("clicked", Msg.Decremented()).children("−"),
    h.text.style({ fontSize: 32, marginHorizontal: 16 }).children(String(model.count)),
    h.button.enabled(model.count > 0).on("clicked", Msg.Reset()).children("Reset")
  )
```

- `h.<tag>` makes an element. Each tag is a Qt widget: `view` is a `QWidget`, `text` a `QLabel`, `button` a
  `QPushButton`.
- Chain `.style()`, `.on()`, props such as `.enabled()`, and `.children()`.
- Children can be elements, strings, arrays, or `false` and `undefined`, which render nothing.

## Layout tags

| Tag          | Widget                   | Props                               |
| ------------ | ------------------------ | ----------------------------------- |
| `view`       | `QWidget` with flexbox   |                                     |
| `scrollView` | `QScrollArea`            |                                     |
| `group`      | `QGroupBox`              | `.title()`                          |
| `tabs`       | `QTabWidget`             | `.selectedIndex()`, `change`        |
| `tab`        | A page of `tabs`         | `.title()`                          |
| `text`       | `QLabel`                 | `.wordWrap()`, `.selectable()`      |
| `image`      | `QLabel` with a pixmap   | `.src(path)`                        |

Inputs, data views, menus and windows have their own pages.

## Layout

```ts
h.view.style({ flexDirection: "row", flex: 1, padding: 16 }).children(
  h.view.style({ flex: 1, marginRight: 16 }).children(/* … */),
  h.view.style({ width: 260 }).children(/* … */)
)
```

- Layout keys are flexbox, through Yoga: `flex`, `flexDirection`, `justifyContent`, `alignItems`, `position`,
  sizes, `margin*` and `padding*`.
- A `view`'s default direction is `column`.
- Padding on a leaf widget, such as a `button`, becomes its content margins.

## Styles

```ts
h.text.attr("id", "status").style({
  color: Qt.palette("placeholder-text"),
  fontWeight: "bold",
  borderRadius: 6
})
```

- Every other key goes to the widget's Qt stylesheet. `Qt.Style` types them.
- `Qt.palette(role)` follows the system's colour scheme, light or dark.
- Removing a key restores the widget's default.

## Props

| Prop                    | What                                                    |
| ----------------------- | ------------------------------------------------------- |
| `.attr("id", "x")`      | Sets `objectName`, for stylesheets and tests            |
| `.attr(name, value)`    | Sets a Qt dynamic property, for stylesheet selectors    |
| `.visible(false)`       | Hides the widget and frees its space                    |
| `.key(k)`               | Keeps an element's identity across reorders, as in a list |
| Anything else           | Calls the Qt setter: `.enabled(b)` calls `setEnabled(b)` |

## Child components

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

- A bound child keeps its Model while the view leaves it out.
- Its widgets are rebuilt when it's placed again. To keep the widgets too, keep it placed inside a
  `.visible(false)` element.
