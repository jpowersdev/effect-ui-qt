---
"@jpowersdev/effect-ui-qt": patch
---

Give back the room of a border a widget's style no longer has. NodeGui turns a stylesheet's `border`, `border-width`, `border-top`, `padding`, `min-width` and similar declarations, including those in `qss`, into Yoga properties that Qt sets when it polishes the widget and never unsets. So when a widget was restyled without its border, the border's room stayed in the layout, and its content stayed inset. The host now unsets each of these the new stylesheet drops, and leaves alone those it still sets, for Qt to apply. A widget no longer needs a `0px` border to give the room back.
