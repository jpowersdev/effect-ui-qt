---
"@jpowersdev/effect-ui-qt": patch
---

Stop screens flickering as they change. NodeGui's `FlexLayout` lays out on a 10ms timer, so after every update each level of nesting moved into place a tick after its parent, and Qt painted the steps in between: new widgets at their default place, then moved, with the background showing through. The NodeGui patch now lays out at once, and a scroll view fits its content to a resized viewport straight away instead of on Qt's next pass. Apps that use the patch need to copy the new patch file and rebuild NodeGui's add-on.
