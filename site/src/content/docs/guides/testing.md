---
title: "Testing"
description: "QtPlay, TestQtEvents and QtTest: testing components with no Qt, or on real widgets."
---

- `QtPlay` acts as a user on `effect/ui`'s `TestHost`, with no Qt involved. Its steps are
  `click`, `type`, `fill`, `pressEnter`, `pressKey`, `shortcut`, `choose`, `slide`,
  `setDate`, `pick`, `activate`, `trigger` (menu actions), `drop`, `closeWindow`,
  `requestClose` and `resize`, plus `Play`'s own `fire` for any event. It adds the matchers
  `toHaveValue`, `toBeChecked`, `toHaveSelectedIndex` and `toBeFocused`.
- `TestQtEvents.layer` fakes the window's events and records what Commands asked of the host.
  `TestQtHost.answerFileDialog` and `answerMessageBox` say what the user picks in the next
  dialog.
- `QtTest.mount` mounts on real widgets in a window (offscreen in tests) and drives them with
  real input, through the NodeGui patch's `QWidget.simulate`: `click`, `doubleClick`,
  `rightClick`, `hover`, `wheel`, `drop`, `type`, `pressEnter`, `pressKey`, `shortcut` (through
  Qt's shortcut handling), and `choose` by keyboard. `trigger` triggers a real menu action,
  and `pick`, `pickNode`, `slide` and `setDate` set item views and inputs. It also answers or
  cancels real dialogs and closes real windows. On stock NodeGui, `click`, `type`,
  `pressEnter`, `choose` and `trigger` fall back to Qt's API or to raising the widget's
  signal, and the other input steps aren't available.

Provide an app's Layers (a Query's implementation, `RouterStack.layer`) around the whole test,
not to `mount` alone: a Layer provided to `mount` closes when `mount` returns.

Tests run with vitest under qode (`scripts/vitest.mjs`, `vitest.config.ts`). Two qode
specifics apply:
- A qode process never exits on its own, because it runs Qt's event loop.
- NodeGui only takes over the run loop if it loads before Node enters its own, so the
  config preloads it and `QtTest` also pumps Qt's events by hand.
