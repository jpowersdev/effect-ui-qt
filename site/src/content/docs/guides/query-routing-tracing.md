---
title: "Query, RouterStack and tracing"
description: "Effect UI's Query and RouterStack on this host, and tracing the renderer."
---

- Effect UI's Query and RouterStack work on this host. `test/effect-ui.test.ts` loads a query
  and drives a screen stack on real widgets. RouterStack keeps covered screens mounted and
  leaves hiding them to the app: draw each screen in `s.el("view").prop("visible", !covered)`.
- `QT_HOST_TRACE=1` logs every structural call the renderer makes on the host.
