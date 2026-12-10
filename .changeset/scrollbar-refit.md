---
"@jpowersdev/effect-ui-qt": patch
---

Fit a scroll view's content beside a scrollbar that appears. When content grew long enough to scroll, the scrollbar it brought narrowed the viewport without resizing the scroll view, so the host never fitted the content again, and it stayed a scrollbar's width too wide, cut off at the right. The NodeGui patch now passes a viewport's resize on to its scroll view, which fits the content as it does on any resize. Apps that use the patch need to copy the new patch file and rebuild NodeGui's add-on.
