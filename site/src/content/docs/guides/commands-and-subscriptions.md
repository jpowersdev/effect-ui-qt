---
title: "Commands and Subscriptions"
description: "Act on widgets through refs, use the clipboard and quit; listen to the window."
sidebar:
  order: 6
---

## Refs

```ts
const draftRef = Qt.ref("draft", "input")
const listRef = Qt.ref("list", "scrollView")

update: {
  PressedFocusDraft: ($) => $.run(QtCommand.focus(draftRef, () => Msg.Done())),
  PressedScrollToEnd: ($) => $.run(QtCommand.scrollTo(listRef, 1_000_000, () => Msg.Done())),
  PressedMeasure: ($) =>
    $.run(QtCommand.measure(listRef, (rect) =>
      Msg.Measured({
        text: Option.match(rect, {
          onNone: () => "Not mounted",
          onSome: ({ width, height }) => `${width}×${height}`
        })
      })
    ))
},
view: (h, model) =>
  h.view.children(
    h.input.ref(draftRef).value(model.draft),
    h.scrollView.ref(listRef).children(/* … */)
  )
```

- `Qt.ref(name, tag)` names a widget. Attach it with `.ref()`.
- The second argument types the Command: `scrollTo` takes only a `scrollView` ref.

## Commands

| Command                                   | What                                           |
| ----------------------------------------- | ---------------------------------------------- |
| `focus(ref, f)`, `blur(ref, f)`           | Move keyboard focus. `f` gets `{ found }` |
| `scrollTo(ref, y, f)`, `scrollBy(ref, dy, f)` | Scroll a `scrollView`. Also takes `{ x, y }` |
| `measure(ref, f)`                         | `Option<{ x, y, width, height }>` in the window |
| `writeClipboardText(text)`                | Copy. Pass `"selection"` for the X11 primary selection |
| `readClipboardText(f)`                    | Paste. Pass `"selection"` for the X11 primary selection |
| `openFile`, `openFiles`, `saveFile`, `chooseDirectory`, `messageBox` | [Dialogs](/effect-ui-qt/guides/menus-and-windows/#file-dialogs) |
| `quit()`                                  | Quit the app                                   |

All are in `QtCommand`. Run one with `$.run(command)`, or after an update with `$.evolve({...}).run(command)`:

```ts
PressedCopy: ($) =>
  $.evolve({ status: `Copied ${$.model.items.length} items` })
    .run(QtCommand.writeClipboardText($.model.items.join("\n")))
```

## Subscriptions

```ts
subscriptions: ({ model }) => [
  QtSubscription.shortcuts([{ keys: "Ctrl+S", message: Msg.PressedSave() }]),
  QtSubscription.onCloseRequested(() => model.saved ? undefined : Msg.RequestedClose()),
  QtSubscription.onKeyPress(({ key }) => Msg.PressedKey({ key })),
  QtSubscription.onResize(({ width, height }) => Msg.Resized({ width, height }))
]
```

| Subscription          | Payload                          | Notes                                       |
| --------------------- | -------------------------------- | ------------------------------------------- |
| `shortcuts(rows)`     |                                  | `{ keys: "Ctrl+S", message }` rows          |
| `onCloseRequested(f)` |                                  | A message keeps the window open             |
| `onKeyPress(f)`       | `{ key, text, ctrl, shift, … }`  | Keys no widget took                         |
| `onResize(f)`         | `{ width, height }`              |                                             |
| `onActivationChange(f)` | `{ active }`                   | The window gained or lost focus             |

Subscriptions follow the Model: `onCloseRequested` above reads `model.saved` each time it runs.
