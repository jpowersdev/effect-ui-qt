---
"@jpowersdev/effect-ui-qt": patch
---

Let a single-line field take the height its style gives it. Like a push button, Qt holds an `input`, `select`, `spinBox` or `dateInput` to the height it prefers, whatever the layout gives it, so a styled `height` did nothing: an `input` styled to 50 stayed 25. These now take a styled height the way buttons do, and keep Qt's sizing otherwise.
