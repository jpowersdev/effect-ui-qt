---
"@jpowersdev/effect-ui-qt": patch
---

Delete each widget's `FlexLayout` before the widget is destroyed to avoid NodeGui's destructor use-after-free on `YGNode`, dispose nested menu and overlay descendants when a subtree unmounts, and unref the `unmounting` thaw timer.
