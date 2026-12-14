---
title: "Inputs"
description: "Controlled text fields, checkboxes, selects, sliders, spin boxes, and date inputs."
sidebar:
  order: 2
---

An input becomes controlled once you bind its value prop (`.value()`, `.checked()`, or `.selectedIndex()`): from then on, the widget mirrors what your Model holds instead of keeping its own state. Leave the value prop off and Qt manages the widget's state itself while still firing events.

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

Here `.value(model.name)` supplies the text, `on("input", …)` reports what the user typed, and `update` decides what stays. After `update` runs, the host reconciles the widget back to the Model's value, so typing `abc` leaves `ABC` in the field and anything past 16 characters is trimmed.

## Input tags

Here is a quick lookup for the form controls covered on this page (`list`, `table`, `tree`, and `tabs` use the same controlled-selection pattern; see [Lists, tables, and trees](/effect-ui-qt/guides/data-views/) and the [API reference](/effect-ui-qt/api/qt/) for the full prop lists):

| Tag | Qt widget | Value prop | Event and payload |
| --- | --- | --- | --- |
| `input` | `QLineEdit` | `.value(string)` | `input`, `enter`: `{ value }` |
| `textarea` | `QPlainTextEdit` | `.value(string)` | `input`: `{ value }` |
| `checkbox` | `QCheckBox` | `.checked(boolean)` | `change`: `{ checked }` |
| `radio` | `QRadioButton` | `.checked(boolean)` | `change`: `{ checked }` |
| `select` | `QComboBox` | `.selectedIndex(n)` | `change`: `{ index, text }` |
| `slider` | `QSlider` | `.value(number)` | `change`: `{ value }` |
| `spinBox` | `QSpinBox` / `QDoubleSpinBox` | `.value(number)` | `change`: `{ value }` |
| `dateInput` | `QDateEdit` | `.value("YYYY-MM-DD")` | `change`: `{ value }` |
| `progress` | `QProgressBar` | `.value(number)` | |
| `button` | `QPushButton` | | `clicked`: `{ checked }` |

## Checkboxes, selects, and radios

Checkboxes and selects follow the same controlled pattern: pass the current value from your Model and update it from `change`.

```ts
h.checkbox.checked(model.subscribed)
  .on("change", ({ checked }) => Msg.ToggledSubscribed({ checked }))
  .children("Subscribe to updates"),
h.select.options(["Small", "Medium", "Large"]).selectedIndex(model.size)
  .on("change", ({ index }) => Msg.ChoseSize({ index }))
```

Radios work the same way, with one difference from standard Qt: `effect-ui-qt` turns off Qt's automatic sibling exclusivity (`autoExclusive`), so clicking a radio doesn't uncheck its siblings behind your back. Your Model decides which option is checked:

```ts
SIZES.map((size, i) =>
  h.radio.key(size).checked(model.size === i)
    .on("change", () => Msg.ChoseSize({ index: i }))
    .children(size)
)
```

## Numbers and dates

Numeric controls share `.range(min, max)` and `.value(n)`, while `dateInput` uses `"YYYY-MM-DD"` ISO strings and opens a calendar popup:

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

`spinBox` also accepts `.prefix()` and `.suffix()`, and both `spinBox` and `slider` accept `.step()`.

Passing `.decimals(n)` tells the host to create a `QDoubleSpinBox` instead of a `QSpinBox`, so adding `.decimals()` later to a spin box created without it has no effect. Include `.decimals(n)` from the first render, or change `.key()` if you need to switch between integer and decimal modes.

## Context menus

Giving a text field (`input` or `textarea`) a `contextMenu` child replaces Qt's built-in Cut, Copy, and Paste menu. See [Context menus](/effect-ui-qt/guides/menus-and-windows/#context-menus) for an example.
