---
title: "Commands and Subscriptions"
description: "Commands act on widgets, the clipboard and dialogs; Subscriptions listen to the window and shortcuts."
---

- `QtCommand`: `focus`, `blur`, `measure`, `scrollTo`, `scrollBy` (through `Qt.ref`s),
  `writeClipboardText`, `readClipboardText` (clipboard or primary selection), `quit`, and
  dialogs: `openFile`, `openFiles`, `saveFile`, `chooseDirectory` (the desktop's own file
  dialog, such as KDE's on Plasma) and `messageBox` (reports the clicked button's label). A
  dialog opens over the window the user is in, a `window` element's or the main one.
  Interrupting a dialog's Command closes it.
- `QtSubscription`: `shortcuts` (Qt's `QShortcut`: `"Ctrl+S"`), `onCloseRequested` (return
  a message to keep the window open), `onKeyPress` (keys no widget consumed), `onResize`,
  `onActivationChange`.

Bound children (`children` on the component, placed with `h.children`) keep their Model while
the view leaves them out, as the showcase's tabs do. Their widgets are built again when
they're placed again. To keep the widgets too, keep the child placed in an element hidden
with `.visible(false)`.
