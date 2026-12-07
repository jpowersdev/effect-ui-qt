---
title: "Inputs"
description: "Text fields, checkboxes, selects, sliders, spin boxes and dates, each controlled by the Model."
sidebar:
  order: 2
---

```ts
update: {
  // Keep at most 16 characters, uppercased.
  UpdatedName: ($, { value }) =>
    $.evolve({ name: value.toUpperCase().slice(0, 16) }),
  SubmittedName: ($) => $.evolve({ name: "" })
},
view: (h, model) =>
  h.input
    .placeholder("Type a name, Enter clears it")
    .value(model.name)
    .on("input", ({ value }) => Msg.UpdatedName({ value }))
    .on("enter", Msg.SubmittedName())
```

Every input is controlled: the widget shows what the Model holds. If `update` doesn't take an edit, or changes
it, the widget is put back once the event has run. Here typing `abc` shows `ABC`.

## Tags

| Tag         | Widget                        | Value prop          | Event and payload                 |
| ----------- | ----------------------------- | ------------------- | --------------------------------- |
| `input`     | `QLineEdit`                   | `.value(string)`    | `input`, `enter`: `{ value }`     |
| `textarea`  | `QPlainTextEdit`              | `.value(string)`    | `input`: `{ value }`              |
| `checkbox`  | `QCheckBox`                   | `.checked(boolean)` | `change`: `{ checked }`           |
| `radio`     | `QRadioButton`                | `.checked(boolean)` | `change`: `{ checked }`           |
| `select`    | `QComboBox`                   | `.selectedIndex(n)` | `change`: `{ index }`             |
| `slider`    | `QSlider`                     | `.value(number)`    | `change`: `{ value }`             |
| `spinBox`   | `QSpinBox`, `QDoubleSpinBox`  | `.value(number)`    | `change`: `{ value }`             |
| `dateInput` | `QDateEdit`                   | `.value("YYYY-MM-DD")` | `change`: `{ value }`          |
| `progress`  | `QProgressBar`                | `.value(number)`    |                                   |
| `button`    | `QPushButton`                 |                     | `clicked`                         |

## Checkboxes and selects

```ts
h.checkbox.checked(model.subscribed)
  .on("change", ({ checked }) => Msg.ToggledSubscribed({ checked }))
  .children("Subscribe to updates"),
h.select.options(["Small", "Medium", "Large"]).selectedIndex(model.size)
  .on("change", ({ index }) => Msg.ChoseSize({ index }))
```

## Radios

```ts
SIZES.map((size, i) =>
  h.radio.key(size).checked(model.size === i)
    .on("change", () => Msg.ChoseSize({ index: i }))
    .children(size)
)
```

A radio doesn't turn its siblings off. The Model decides which one is checked.

## Numbers and dates

```ts
h.spinBox.range(1, 99).value(model.quantity)
  .on("change", ({ value }) => Msg.SetQuantity({ value })),
h.spinBox.decimals(2).prefix("€ ").step(0.5).range(0, 1000).value(model.price)
  .on("change", ({ value }) => Msg.SetPrice({ value })),
h.slider.range(0, 100).value(model.progress)
  .on("change", ({ value }) => Msg.SetProgress({ value })),
h.progress.range(0, 100).value(model.progress),
h.dateInput.value(model.date).on("change", ({ value }) => Msg.SetDate({ value }))
```

- `.decimals(n)` makes a `spinBox` a `QDoubleSpinBox`.
- `.prefix()`, `.suffix()`, `.range()` and `.step()` apply to spin boxes.

## Context menus

An input's only child is a `contextMenu`, which replaces its own Cut, Copy and Paste menu. See
[Menus, dialogs and windows](/effect-ui-qt/guides/menus-and-windows/#context-menus).
