---
title: "Keyboard and mouse"
description: "Window shortcuts, key press handlers, focus management, pointer events, and drag and drop."
sidebar:
  order: 5
---

Keyboard input in `effect-ui-qt` has three layers: window-scoped shortcuts (`QtSubscription.shortcuts`), `keydown` handlers on a focused widget (or its ancestors) that see a key before the widget does, and window-level `onKeyPress` for keys no widget took. Pointer events and drag-and-drop attach directly to elements with `.on()`.

## Shortcuts

Use `QtSubscription.shortcuts` for commands scoped to the active window:

```ts
subscriptions: () => [
  QtSubscription.shortcuts([
    { keys: "Ctrl+L", message: Msg.PressedFocusDraft() },
    { keys: "Ctrl+S", message: Msg.PressedSave() },
    { keys: "Ctrl+Q", message: Msg.PressedQuit() }
  ])
]
```

Shortcuts are backed by Qt's `QShortcut`, so they work wherever focus is in the window — with one exception: a focused text field still keeps keys it claims, like `Ctrl+A` for Select All. (If you need to override a key a text field claims, use `keydown` with `whileTyping: true` below.) Following Qt's convention, `Ctrl` maps to Command (`⌘`) on macOS.

If a command belongs in a menu, bind `.shortcut()` on the menu `action` instead of repeating the sequence in `QtSubscription.shortcuts`; registering the same sequence twice makes it ambiguous to Qt and fires neither.

## Key presses

Attach `keydown` to an element (or an ancestor container) to intercept keys while focus is inside it. `QtKeyboard.match` turns a table of bindings into a handler that returns the first matching Message:

```ts
h.list.items(rows).on(
  "keydown",
  QtKeyboard.match([
    { key: "up", repeat: true, message: Msg.Previous() },
    { key: "down", repeat: true, message: Msg.Next() },
    { key: "delete", message: Msg.Deleted() }
  ]),
  { preventDefault: true }
)
```

`keydown` runs on the innermost element with a handler, starting from the focused widget, before the widget handles the key itself. Passing `{ preventDefault: true }` as `.on()`'s third argument stops the widget from also processing a key your handler matched.

A few `QtKeyboard.match` defaults are worth knowing up front:
- **Editable focus**: bindings are skipped while a text field (`input` or `textarea`) has focus — including navigation and action keys like arrows and `delete` — unless a binding sets `whileTyping: true`.
- **Auto-repeat**: held keys are ignored unless a binding sets `repeat: true` (as `up` and `down` do above).
- **Modifiers**: `ctrl`, `alt`, and `meta` default to `false` and must match exactly (so `Ctrl+Up` won't match `{ key: "up" }`), while `shift` is ignored unless specified.

For keys that no widget handled, subscribe at the window level:

```ts
QtSubscription.onKeyPress(({ key }) => Msg.PressedKey({ key }))
```

`QtKeyboard.match` works with `onKeyPress` too. Key event payloads include `key` (lowercase names such as `"escape"`, `"return"`, `"up"`, or a lowercase printable character — `Shift+A` reports `"a"`), `text`, `editable`, modifier flags (`ctrl`, `shift`, `alt`, `meta`), and `repeat`.

## Focus

You can drive focus from your Model with `.focused()` and listen for transitions with `focus` and `blur`:

```ts
h.input.focused(true)
h.input.on("focus", Msg.Focused()).on("blur", Msg.Blurred())
```

`.focused()` is controlled: on each render, the host gives focus to the widget (or clears it) to match the boolean value. When you want to move focus imperatively in response to a Message — like `Ctrl+L` focusing the draft field — use [refs and `QtCommand.focus`](/effect-ui-qt/guides/commands-and-subscriptions/#refs) instead.

## Pointer events

Every widget supports `mousedown`, `mouseup`, `click`, `doubleclick`, `mousemove`, `mouseenter`, `mouseleave`, and `wheel`:

```ts
h.view
  .on("click", Msg.Clicked())
  .on("wheel", ({ deltaY }) => Msg.Wheeled({ delta: deltaY }))
  .on("mouseenter", Msg.Hovered({ hovering: true }))
  .on("mouseleave", Msg.Hovered({ hovering: false }))
  .on("mousemove", ({ x, y }) => Msg.Moved({ x, y }))
```

Press, move, and wheel events carry widget-local `x` and `y` coordinates, `button`, and modifier flags, and propagate from a child up to the innermost ancestor with a handler (interactive controls like buttons consume their own presses). On `wheel`, one notch is `1` and positive `deltaY` scrolls away from the user — the opposite sign of the DOM.

`mouseenter` and `mouseleave` fire directly on the widget with zeroed coordinates, `button: "none"`, and no modifiers. Use them to track whether the pointer is inside a widget, and `mousemove` when you need its position.

## Drag and drop

Attaching `drop`, `dragenter`, or `dragleave` automatically enables drop acceptance on that widget for drags carrying local files or text:

```ts
h.list.items(titles)
  .on("dragenter", Msg.DragEntered())
  .on("dragleave", Msg.DragLeft())
  .on("drop", ({ paths }) => Msg.DroppedFiles({ paths }))
```

`drop` carries local file `paths` and dropped `text`, and replaces the widget's own drop behavior (so an `input` with a `drop` handler won't insert dropped text itself). Because a successful drop fires `drop` rather than `dragleave`, clear any drop-target highlight in your `drop` handler (`Msg.DroppedFiles`) as well as in `dragleave`.
