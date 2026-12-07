---
title: "Keyboard and mouse"
description: "Shortcuts, key presses, pointer events, and drag and drop."
sidebar:
  order: 5
---

## Shortcuts

```ts
subscriptions: () => [
  QtSubscription.shortcuts([
    { keys: "Ctrl+L", message: Msg.PressedFocusDraft() },
    { keys: "Ctrl+S", message: Msg.PressedSave() },
    { keys: "Ctrl+Q", message: Msg.PressedQuit() }
  ])
]
```

- These go through Qt's `QShortcut`, so they work wherever focus is in the window.
- `Ctrl` is Command on macOS, as in Qt.
- A menu `action`'s `.shortcut()` also works, and shows in the menu.

## Key presses

```ts
h.list.items(rows).on("keydown", QtKeyboard.match([
  { key: "up", message: Msg.Previous() },
  { key: "down", message: Msg.Next() },
  { key: "delete", message: Msg.Deleted() }
]))
```

- `keydown` goes to the innermost element with a handler, starting from the focused widget, before the widget
  handles the key itself.
- `QtKeyboard.match` returns the first matching row's message. Rows skip keys typed into a text field unless
  they set `whileTyping: true`.
- Pass `{ preventDefault: true }` as `.on`'s third argument to stop the widget handling a key the handler took.

For keys no widget took, subscribe to the whole window:

```ts
QtSubscription.onKeyPress(({ key }) => Msg.PressedKey({ key }))
```

The payload has `key`, `text`, `ctrl`, `shift`, `alt`, `meta` and `repeat`.

## Focus

```ts
h.input.focused(true)
h.input.on("focus", Msg.Focused()).on("blur", Msg.Blurred())
```

`.focused()` is controlled. To move focus from `update` instead, see
[refs](/effect-ui-qt/guides/commands-and-subscriptions/#refs).

## Pointer events

```ts
h.view
  .on("click", Msg.Clicked())
  .on("wheel", ({ deltaY }) => Msg.Wheeled({ delta: deltaY }))
  .on("mouseenter", Msg.Hovered({ hovering: true }))
  .on("mouseleave", Msg.Hovered({ hovering: false }))
  .on("mousemove", ({ x, y }) => Msg.Moved({ x, y }))
```

- Every widget has `mousedown`, `mouseup`, `click`, `doubleclick`, `mousemove`, `mouseenter`, `mouseleave` and
  `wheel`.
- The payload has `x` and `y` in the widget, `button`, and the modifier keys.
- An event goes to the innermost element under the pointer with a handler. A widget that handles the mouse
  itself, such as a button, keeps its presses.

## Drag and drop

```ts
h.list.items(titles).on("drop", ({ paths }) => Msg.DroppedFiles({ paths }))
```

- `drop` carries local file `paths` and `text`.
- `dragenter` and `dragleave` let the view highlight the target.
