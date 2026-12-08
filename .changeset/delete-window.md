---
"@jpowersdev/effect-ui-qt": patch
---

`QtHost.openWindow` (and so `QtHost.run` and `QtHost.layer`) now deletes its window when its Scope closes, where it only closed it. A test that mounts with `QtTest.mount` no longer leaves a hidden window behind.
