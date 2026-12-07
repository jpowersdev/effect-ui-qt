# Showcase

The host's everyday features in one window, and the example to edit while it runs.

![The showcase on KDE Plasma](../../docs/showcase-plasma.png)

## What it shows

- **The basics:** a field and a button that add to a list, a checkbox, a select, a slider
  and a text area.
- **Commands through refs:** scroll the list to its end, measure a widget, copy to the
  clipboard, and move focus.
- **Shortcuts:** Ctrl+L focuses the field, Ctrl+S saves and Ctrl+Q quits.
- **A close veto:** with unsaved changes, closing the window keeps it open and says why.
- **Window Subscriptions:** the footer follows the window's size and the last key pressed.
- **Bound children:** each tab's counter keeps its count while the other tab is showing.
- **Hot reload:** `main.ts` provides `QtHot.layer`. Edit `Showcase.ts` while the window is
  open, and it takes the new code and keeps its state.

## Run it

From the repository root, in the flake's dev shell (see the main README's
[Development](../../README.md#development) section):

```sh
pnpm showcase
```

## Files

- `Showcase.ts`: the component, and the `Tally` child the tabs hold
- `main.ts`: opens it in a window, with hot reload
- `test/Showcase.play.test.ts` (repository root): drives it with `QtPlay`, with no Qt
- `test/QtHost.test.ts` (repository root): drives it on real widgets
