# Counter

The smallest example: a number, two buttons and a text field.

![The counter on KDE Plasma](../../docs/counter-plasma.png)

## What it shows

- **A component from start to finish:** a Model, messages, an update and a view, opened in a
  window with `QtHost.run`.
- **A controlled field:** the Model keeps the name uppercased and at most 16 characters, and
  the field shows what the Model holds, whatever was typed. Enter clears it.
- **Props that follow the Model:** Quit is enabled only while the count isn't zero.
- **The window title:** `Head.title` puts the count in it.
- **A Command:** Quit runs `QtCommand.quit()`.

## Run it

From the repository root, in the flake's dev shell (see the main README's
[Development](../../README.md#development) section):

```sh
pnpm example
```

## Files

- `Counter.ts`: the component
- `main.ts`: opens it in a window
- `test/QtHost.test.ts` (repository root): clicks and types on the real widgets
