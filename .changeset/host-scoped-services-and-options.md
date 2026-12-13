---
"@jpowersdev/effect-ui-qt": minor
---

Make `QtHost` window listener lifetime and options explicit: replace `QtHost.windowServices` with scoped `QtHost.makeWindowServices` (detaching native listeners when its Scope closes), rename `QtHost.Root` to `QtHost.MainWindow` and `QtHost.MountOptions` to `QtHost.RunOptions`, and move `applicationStyleSheet` and `onOpen` off `WindowOptions` onto `LayerOptions` and `RunOptions` (and `QtTest.TestOptions.applicationStyleSheet`).
