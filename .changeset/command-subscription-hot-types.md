---
"@jpowersdev/effect-ui-qt": minor
---

Disambiguate public option and payload types: rename `QtCommand.FileDialogOptions` to `QtCommand.FilePickerOptions`, rename `QtSubscription.ClosePayload` to `QtSubscription.CloseRequestPayload`, and narrow `QtHot.reload`'s return type to `Promise<QtHot.ReloadOutcome>` (`Exclude<Outcome, "failed">`).
