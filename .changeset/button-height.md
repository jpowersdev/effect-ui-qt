---
"@jpowersdev/effect-ui-qt": patch
---

Let a push button take the height its style gives it. Qt holds a `QPushButton` to the height it prefers, whatever the layout gives it, so a button's `height`, `minHeight`, `maxHeight`, `flex` in a column, or absolute `top` and `bottom` did nothing. The host now lets a button styled to a height take it. Other buttons keep Qt's sizing, so a button beside a taller widget in a row still doesn't stretch to it.
