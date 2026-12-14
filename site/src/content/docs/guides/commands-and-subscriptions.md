---
title: "Commands and Subscriptions"
description: "Run imperative widget actions with refs, use the clipboard or dialogs, and subscribe to window events."
sidebar:
  order: 6
---

While `view` stays declarative, desktop apps still need to talk to the window imperatively and react to window-level events. **Subscriptions** (`QtSubscription`) bring window events into `update` as Messages, and **Commands** (`QtCommand`) let `update` ask the host to do something in response. For example, when the user tries to close a window with unsaved changes, `QtSubscription.onCloseRequested` sends `Msg.RequestedClose()`, and once the user confirms, `update` runs `QtCommand.quit()`.

## Refs

When `update` needs to act on a specific mounted widget, create a typed ref with `Qt.ref(name, tag)` and attach it in `view` with `.ref()`:

```ts
const draftRef = Qt.ref("draft", "input")
const listRef = Qt.ref("list", "scrollView")

// Inside your component's .make({ ... }):
update: {
  PressedFocusDraft: ($) =>
    $.run(QtCommand.focus(draftRef, () => Msg.Done())),
  PressedScrollToEnd: ($) =>
    $.run(QtCommand.scrollTo(listRef, 2_147_483_647, () => Msg.Done())),
  PressedMeasure: ($) =>
    $.run(
      QtCommand.measure(listRef, (rect) =>
        Msg.Measured({
          text: Option.match(rect, {
            onNone: () => "Not mounted",
            onSome: ({ width, height }) => `${width}×${height}`
          })
        })
      )
    )
},
view: (h, model) =>
  h.view.children(
    h.input.ref(draftRef).value(model.draft),
    h.scrollView.ref(listRef).children(/* … */)
  )
```

The second argument to `Qt.ref` types the widget so commands can check it at compile time: `QtCommand.scrollTo` only accepts a `scrollView` ref, for example. Because Qt clamps scroll positions to the scrollbar's maximum, passing Qt's max 32-bit integer (`2_147_483_647`) scrolls any `scrollView` to the end.

## Commands

All built-in Qt commands live in `QtCommand` (see the [API reference](/effect-ui-qt/api/qtcommand/) for full signatures):

| Command | What it does |
| --- | --- |
| `focus(ref, f)`, `blur(ref, f)` | Move or clear focus; `f` receives `{ found }` (`false` if not mounted) |
| `scrollTo(ref, pos, f)`, `scrollBy(ref, delta, f)` | Scroll a `scrollView` in pixels (number for vertical, or `{ x, y }`); `f` receives `{ found }` |
| `measure(ref, f)` | Measure bounds in pixels relative to the window's content (`Option<{ x, y, width, height }>`) |
| `writeClipboardText(text, mode?)` | Copy text (`mode` defaults to `"clipboard"`, or `"selection"`) |
| `readClipboardText(f, mode?)` | Read text (`""` when the clipboard holds no text; `mode` defaults to `"clipboard"`) |
| `openFile`, `openFiles`, `saveFile`, `chooseDirectory`, `messageBox` | [File dialogs](/effect-ui-qt/guides/menus-and-windows/#file-dialogs) and [message boxes](/effect-ui-qt/guides/menus-and-windows/#message-boxes) |
| `quit()` | Close the main window and end `QtHost.run` without asking `onCloseRequested` |

The `"selection"` clipboard mode targets the Linux primary selection (X11 and Wayland). Elsewhere, writes to `"selection"` are ignored and reads return `""`.

Run a command from `update` with `$.run(command)`, or chain it onto a Model change with `$.evolve({...}).run(command)`:

```ts
PressedCopy: ($) =>
  $.evolve({ status: `Copied ${$.model.items.length} items` })
    .run(QtCommand.writeClipboardText($.model.items.join("\n")))
```

## Subscriptions

Subscriptions listen for window-level events and turn them into Messages. Effect UI calls `subscriptions` again after every update, so handlers like `onCloseRequested` always see the latest Model:

```ts
subscriptions: ({ model }) => [
  QtSubscription.shortcuts([
    { keys: "Ctrl+S", message: Msg.PressedSave() }
  ]),
  QtSubscription.onCloseRequested(() =>
    model.saved ? undefined : Msg.RequestedClose()
  ),
  QtSubscription.onKeyPress(({ key }) => Msg.PressedKey({ key })),
  QtSubscription.onResize(({ width, height }) =>
    Msg.Resized({ width, height })
  )
]
```

| Subscription | Payload | Notes |
| --- | --- | --- |
| `shortcuts(rows)` | | Window-scoped `{ keys, message }` entries (see [Shortcuts](/effect-ui-qt/guides/keyboard-and-mouse/#shortcuts)) |
| `onCloseRequested(f)` | | By default, returning a Message refuses the close (`preventDefault: false` sends it while still allowing close) |
| `onKeyPress(f)` | `{ key, text, editable, ctrl, shift, alt, meta, repeat }` | Keys no widget handled |
| `onResize(f)` | `{ width, height }` | The window's new size, in pixels |
| `onActivationChange(f)` | `{ active }` | Window gained or lost active focus |

`onCloseRequested` runs only when the user closes the window (close button, Alt+F4, or the desktop), while `QtCommand.quit()` skips it — so a confirmation flow can refuse the close, ask the user, and finish with `QtCommand.quit()` without looping.
