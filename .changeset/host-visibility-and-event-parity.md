---
"@jpowersdev/effect-ui-qt": patch
---

Implement `Renderer.Host.visible` on `QtHost` and `QtPlay`, honor `drawn()` in `QtSubscription.shortcuts`, derive `editable` from `window.focusWidget()` on window key presses, wire `QtHost.layer` services before `show()`/`onOpen`, defer `QShortcut` deletion with `deleteLater()`, match `TestQtEvents` listener-unsubscribe parity in `QtHost`, and toggle checkable actions in `QtPlay.click`.
