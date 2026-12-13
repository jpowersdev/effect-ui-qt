---
"@jpowersdev/effect-ui-qt": patch
---

Harden dialog, pointer, teardown, and style boundaries: scope dialog parenting per root window stack, short-circuit pre-aborted `AbortSignal` dialogs and settle `QMessageBox` on `Hide`, stop `click`/`drop` listeners from swallowing events after handler removal, clear `pendingRevert` and detached `QMenuBar` state on teardown, inline `WindowServicesOptions.onDialog`'s type, validate widget `id` selectors, non-`qss` style values, ISO dates, and tree node uniqueness/acyclicity, gate `QT_HOST_TRACE` on non-falsy values with redacted text lengths, and centralize NodeGui patch capability probes.
