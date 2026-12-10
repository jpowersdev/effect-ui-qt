---
"@jpowersdev/effect-ui-qt": patch
---

Resize a widget when its content changes. NodeGui's `FlexLayout` measured each widget once and kept that size, so a label whose text changed, such as a badge going from "Everything" to "Dates", stayed the size of its first text. The NodeGui patch now measures a widget again when Qt says its size hint changed, and passes the change on to the layouts around it. Apps that use the patch need to copy the new patch file and rebuild NodeGui's add-on.
