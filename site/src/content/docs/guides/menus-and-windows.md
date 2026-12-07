---
title: "Menus, dialogs and windows"
description: "Menu bars, context menus, tray icons, file and message dialogs, extra windows, and closing the main window."
sidebar:
  order: 4
---

## Menu bars

```ts
h.menuBar.children(
  h.menu.title("&File").children(
    h.action.shortcut("Ctrl+O").on("triggered", Msg.PressedOpen()).children("Open…"),
    h.action.shortcut("Ctrl+S").on("triggered", Msg.PressedSave()).children("Save"),
    h.separator,
    h.action.shortcut("Ctrl+Q").on("triggered", Msg.PressedQuit()).children("Quit")
  ),
  h.menu.title("&Note").children(
    h.action.enabled(note !== undefined).on("triggered", Msg.DeletedNote()).children("Delete")
  )
)
```

- A `menuBar` can sit anywhere in the view. It isn't laid out; it becomes the window's menu bar.
- A `menu` inside a `menu` is a submenu.
- An `action` takes `.shortcut()`, `.enabled()`, `.checkable()` and a controlled `.checked()`. Its `triggered`
  payload is `{ checked }`.
- `&` in a title marks the Alt-key mnemonic.

## Context menus

```ts
h.list.items(titles).children(
  h.contextMenu.children(
    h.action.on("triggered", Msg.AddedNote()).children("Add Note"),
    h.separator,
    h.action.on("triggered", Msg.DeletedNote()).children("Delete")
  )
)
```

Any widget takes a `contextMenu` child. It opens on a right-click.

## Tray icons

```ts
h.trayIcon.icon(iconPath).tooltip("Notes").on("activated", Msg.ActivatedTray()).children(
  h.menu.children(h.action.on("triggered", Msg.PressedQuit()).children("Quit Notes"))
)
```

The `activated` payload's `reason` is `"trigger"`, `"doubleClick"`, `"middleClick"` or `"context"`.

## File dialogs

```ts
const openDialog = QtCommand.openFile(
  Option.match({
    onNone: () => Msg.Cancelled(),
    onSome: (path) => Msg.ChoseOpenPath({ path })
  }),
  { title: "Open notes", filter: "Notes (*.json)" }
)

update: {
  PressedOpen: ($) => $.run(openDialog),
  ChoseOpenPath: ($, { path }) => $.run(ReadNotes.make({ path }))
}
```

| Command                      | Result                       |
| ---------------------------- | ---------------------------- |
| `QtCommand.openFile`         | `Option<string>`             |
| `QtCommand.openFiles`        | `ReadonlyArray<string>`, empty if cancelled |
| `QtCommand.saveFile`         | `Option<string>`; takes `defaultSuffix` |
| `QtCommand.chooseDirectory`  | `Option<string>`             |

The dialog is the desktop's own, such as KDE's on Plasma, and opens over the window the user is in.

## Message boxes

```ts
const askUnsaved = QtCommand.messageBox(
  {
    title: "Unsaved changes",
    text: "Save your changes first?",
    icon: "question",
    buttons: ["Save", "Discard", "Cancel"]
  },
  (choice) => Msg.Answered({ choice: Option.getOrElse(choice, () => "Cancel" as const) })
)
```

`choice` is the clicked button's label, or `None` if the box was closed.

## Extra windows

```ts
model.about &&
  h.window.title("About Notes").size(320, 150).modal(true).on("close", Msg.ClosedAbout()).children(
    h.text.children("A small app on Effect UI and Qt."),
    h.button.on("clicked", Msg.ClosedAbout()).children("OK")
  )
```

- A `window` shows while it's in the view. To close it, take it out of the view.
- With a `close` handler, the user's close button sends the message and the window stays until the view drops
  it. Without one, Qt hides it.

## The main window

```ts
subscriptions: ({ model }) => [
  QtSubscription.onCloseRequested(() => model.saved ? undefined : Msg.RequestedClose()),
  QtSubscription.onResize(({ width, height }) => Msg.Resized({ width, height }))
],
head: ({ model }) => [Head.title(`${model.saved ? "" : "• "}Notes`)]
```

- `onCloseRequested` keeps the window open when it returns a message. Return `undefined` to let it close.
- `Head.title` sets the window title.
- `QtCommand.quit()` quits the app.
