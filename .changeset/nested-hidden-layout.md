---
"@jpowersdev/effect-ui-qt": patch
---

Lay out a hidden subtree again when it's shown. A view hidden with `visible(false)` inside another hidden view could come back blank: Yoga sizes everything under a `display: none` view at zero, a layout that ran there in the meantime set its children to zero, and the views in between came back at their old size, so nothing laid them out again. The host now notes a change under a hidden view and, when that view is shown, runs the layouts below it again. A view hidden and shown with nothing changed under it costs nothing extra.
