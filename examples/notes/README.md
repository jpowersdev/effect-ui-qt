# Notes

A small notes app, and the example closest to a real desktop program.

![The notes app on KDE Plasma](../../docs/notes-plasma.png)

## What it shows

- **A menu bar** with shortcuts, and a context menu on the list of notes.
- **File dialogs:** open and save notes as JSON on disk.
- **Drag and drop:** drop a `.json` file on the list to open it.
- **A confirmation** before losing unsaved work, with a message box.
- **A second window:** About is a `window` element the Model shows and hides.
- **A tray icon** with its own menu.
- **Hot reload:** `main.ts` provides `QtHot.layer`, so edits to `Notes.ts` apply while the
  window is open.

## Run it

From the repository root, in the flake's dev shell (see the main README's
[Development](../../README.md#development) section):

```sh
pnpm notes
```

## Files

- `Notes.ts`: the component
- `main.ts`: opens it in a window, with hot reload
- `test/Notes.test.ts` (repository root): drives the app on real widgets, dialogs included
