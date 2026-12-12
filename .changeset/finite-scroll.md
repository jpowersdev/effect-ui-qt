---
"@jpowersdev/effect-ui-qt": patch
---

`QtCommand.scrollTo` and `QtCommand.scrollBy` take finite positions only (`Schema.Finite` in place of `Schema.Number`), since a scrollbar can't go to `NaN` or `Infinity`. The examples and docs use `Schema.Finite` for their numbers too.
