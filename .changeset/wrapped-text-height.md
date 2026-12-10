---
"@jpowersdev/effect-ui-qt": patch
---

Fit wrapped text to its height. NodeGui's `FlexLayout` measured every widget by its size hint alone, so a word-wrapped label guessed where its lines would break and usually came out taller than its text, more so when selectable, with the extra showing as space above and below it. The NodeGui patch now measures text that wraps at the width it gets. Apps that use the patch need to copy the new patch file and rebuild NodeGui's add-on.
