---
title: "Menus, dialogs, and windows"
description: "Menu bars, context menus, tray icons, file dialogs, message boxes, extra windows, and main window lifecycle."
sidebar:
  order: 4
---

Some desktop pieces — menu bars, context menus, tray icons, and extra windows — are described in `view`, and the host attaches them itself instead of laying them out with flexbox. One-shot interactions like file dialogs, message boxes, and quitting work differently: you run them as a `QtCommand` from `update`.

## Menu bars

Place a `menuBar` anywhere inside a view and the host attaches it to the enclosing window:

```ts
h.menuBar.children(
  h.menu.title("&File").children(
    h.action.shortcut("Ctrl+O")
      .on("triggered", Msg.PressedOpen())
      .children("Open…"),
    h.action.shortcut("Ctrl+S")
      .on("triggered", Msg.PressedSave())
      .children("Save"),
    h.separator,
    h.action.shortcut("Ctrl+Q")
      .on("triggered", Msg.PressedQuit())
      .children("Quit")
  ),
  h.menu.title("&Note").children(
    h.action.enabled(note !== undefined)
      .on("triggered", Msg.DeletedNote())
      .children("Delete")
  )
)
```

Nest a `menu` inside another `menu` to make a submenu, and prefix a letter with `&` in a title to mark its Alt-key mnemonic. Actions accept props such as `.shortcut()`, `.enabled()`, `.icon()`, `.checkable()`, and a controlled `.checked()`. Their `triggered` event carries `{ checked }` — the action's state after the trigger, which only matters for checkable actions.

## Context menus

Attach a `contextMenu` child to any widget to open a menu on right-click:

```ts
h.list.items(titles).children(
  h.contextMenu.children(
    h.action.on("triggered", Msg.AddedNote()).children("Add Note"),
    h.separator,
    h.action.on("triggered", Msg.DeletedNote()).children("Delete")
  )
)
```

On a text field (`input` or `textarea`), a `contextMenu` child replaces Qt's built-in Cut, Copy, and Paste menu.

## Tray icons

Like `menuBar`, `trayIcon` can sit anywhere in your view without affecting layout. Give it a `menu` child for its tray menu:

```ts
h.trayIcon.icon(iconPath).tooltip("Notes")
  .on("activate", Msg.ActivatedTray())
  .children(
    h.menu.children(
      h.action.on("triggered", Msg.PressedQuit()).children("Quit Notes")
    )
  )
```

The `activate` event carries `{ reason }`, which is `"trigger"`, `"doubleClick"`, `"middleClick"`, `"context"`, or `"unknown"`.

## File dialogs

Dialogs connect straight to your menu actions: choosing **File → Open…** above sends `PressedOpen`, its `update` handler runs `QtCommand.openFile`, and picking a file sends `ChoseOpenPath` back into `update`.

```ts
const openDialog = QtCommand.openFile(
  Option.match({
    onNone: () => Msg.Canceled(),
    onSome: (path) => Msg.ChoseOpenPath({ path })
  }),
  { title: "Open notes", filter: "Notes (*.json)" }
)

// Inside your component's .make({ ... }):
update: {
  PressedOpen: ($) => $.run(openDialog),
  ChoseOpenPath: ($, { path }) => $.run(ReadNotes.make({ path }))
}
```

| Command | Result passed to callback |
| --- | --- |
| `QtCommand.openFile` | `Option<string>` |
| `QtCommand.openFiles` | `ReadonlyArray<string>` (empty if canceled) |
| `QtCommand.saveFile` | `Option<string>` (accepts `defaultSuffix`) |
| `QtCommand.chooseDirectory` | `Option<string>` |

Qt's `QFileDialog` uses the platform's own file dialog when available (such as KDE's on Plasma). Both file dialogs and message boxes open over the window the user is in (the topmost visible window of your app, falling back to its main window).

## Message boxes

For confirmations and alerts, run `QtCommand.messageBox` with the button labels you want:

```ts
const askUnsaved = QtCommand.messageBox(
  {
    title: "Unsaved changes",
    text: "Save your changes first?",
    icon: "question",
    buttons: ["Save", "Discard", "Cancel"]
  },
  (choice) =>
    Msg.Answered({
      choice: Option.getOrElse(choice, () => "Cancel" as const)
    })
)
```

Button order matters: the first button is the default (activated by Enter), so avoid putting a destructive action first. When there are two or more buttons, Escape selects the last one — putting `"Cancel"` last means Escape delivers `Option.some("Cancel")`. The callback receives `Option.none()` if the dialog closes without a button choice.

## Extra windows

Secondary windows are declarative: render an `h.window` while it should be open, and omit it from `view` to close it.

```ts
model.about &&
  h.window.title("About Notes").size(320, 150).modal(true)
    .on("close", Msg.ClosedAbout())
    .children(
      h.text.children("A small app built with Effect UI and Qt."),
      h.button.on("clicked", Msg.ClosedAbout()).children("OK")
    )
```

`.modal(true)` makes the window application-modal. When you attach a `close` handler, clicking the window's close button dispatches your Message and keeps the window open until `update` and `view` remove it. Without a `close` handler, Qt hides the window while `view` still renders it, and the host won't re-show it until it leaves the view and comes back — so always attach `.on("close", ...)` when your Model tracks whether the window is open.

## The main window

Manage the main window's title bar with `Head.title`, and react to close requests or resizes with `QtSubscription`:

```ts
subscriptions: ({ model }) => [
  QtSubscription.onCloseRequested(() =>
    model.saved ? undefined : Msg.RequestedClose()
  ),
  QtSubscription.onResize(({ width, height }) =>
    Msg.Resized({ width, height })
  )
],
head: ({ model }) => [Head.title(`${model.saved ? "" : "• "}Notes`)]
```

Returning a Message from `onCloseRequested` refuses the close and dispatches that Message — useful for prompting to save unsaved changes — while returning `undefined` lets the window close normally.

`QtCommand.quit()` closes the window and ends `QtHost.run` without asking `onCloseRequested`, so it can't be refused. That's what lets an unsaved-changes prompt finish by calling `QtCommand.quit()` without looping back into `onCloseRequested` — and it also means a **File → Quit** action bypasses `onCloseRequested` unless your `update` handler checks `model.saved` first.
