---
"@jpowersdev/effect-ui-qt": minor
---

Clean up the `Qt` vocabulary contracts: gate `VoidElement.title()` to `"group" | "tab" | "window" | "menu"` tags at compile time, remove the unsupported `activate` event from `tabs` (`EventsOf<"tabs">` and `QtPlay.activate`), remove the unused `Qt.SliderPayload` alias, and rename `trayIcon`'s `activated` event to `activate` for consistency with `list`, `table`, and `tree`.
