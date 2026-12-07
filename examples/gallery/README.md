# Gallery

A tour of the widgets beyond the basics, on three tabs.

![The gallery on KDE Plasma](../../docs/gallery-plasma.png)

## What it shows

- **Inputs:** a group box, radio buttons, whole-number and decimal spin boxes, a date field,
  a slider and a progress bar, all controlled by the Model.
- **Data:** a table and a tree built from props, with selection and activation events.
- **Pointer:** click, wheel, hover and move events, and dropping files or text on a widget.

## Run it

From the repository root, in the flake's dev shell (see
[Setup](https://jpowersdev.github.io/effect-ui-qt/development/setup/)):

```sh
pnpm gallery
```

## Files

- `Gallery.ts`: the component
- `main.ts`: opens it in a window
- `test/Gallery.test.ts` (repository root): drives each tab on real widgets
