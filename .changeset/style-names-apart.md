---
"@jpowersdev/effect-ui-qt": patch
---

Keep the names styled widgets get apart across windows. The host names a styled widget without an `id` for its style to select on, and each window counted from 1, so two windows gave out the same names. A style selects any widget inside with its name, so a window inside another's styled widget could take on its style. One counter now serves every window, behind a prefix picked at random when the library loads, so a second copy of the library in the same process gives out other names.
