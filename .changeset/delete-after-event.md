---
"@jpowersdev/effect-ui-qt": patch
---

Fix a crash when an event's handler removes the widget the event was sent to, such as a click on a tab that swaps the layout, or a button its click replaces. The host deleted a removed widget while Qt was still delivering the event to it. It now takes the widget off the screen at once and deletes it on the next turn of the event loop, and events that reach it in between reach no handler.
