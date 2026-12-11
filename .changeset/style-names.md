---
"@jpowersdev/effect-ui-qt": patch
---

Style widgets faster. NodeGui scopes a widget's inline style to its object name, and names a widget that has none with a cuid2 id, which took about 85 µs per widget: most of what styling one cost. The host now names a styled widget without an `id` from a counter (`__style1`, `__style2`, …) before styling it. Mounting 2,000 styled widgets went from about 740 ms to about 430 ms. A widget's `id`, when it has one, is still its object name.
