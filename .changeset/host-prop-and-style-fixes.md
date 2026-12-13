---
"@jpowersdev/effect-ui-qt": patch
---

Fix three `QtHost` prop and style update bugs: invalidate the object-prop cache when a prop is removed so re-applying the same `options`, `style`, `items`, `rows`, `columns` or `nodes` succeeds; restore default Qt values when setter-backed props (`enabled`, `readOnly`, `placeholder`, `tooltip`, `step`, `prefix`, `suffix`, `wordWrap`) are omitted; and bypass NodeGui's `setInlineStyle` memoization after an `id` rename so painted inline styles keep matching the widget's new `objectName`.
