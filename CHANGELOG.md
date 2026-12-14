# @jpowersdev/effect-ui-qt

## 0.2.3

### Patch Changes

- [#50](https://github.com/jpowersdev/effect-ui-qt/pull/50) [`e4a88d5`](https://github.com/jpowersdev/effect-ui-qt/commit/e4a88d56d47aaa8ceb2ed08a9a13ce0be0befca3) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Delete each widget's `FlexLayout` before the widget is destroyed to avoid NodeGui's destructor use-after-free on `YGNode`, dispose nested menu and overlay descendants when a subtree unmounts, and unref the `unmounting` thaw timer.

## 0.2.2

### Patch Changes

- [#44](https://github.com/jpowersdev/effect-ui-qt/pull/44) [`641ea13`](https://github.com/jpowersdev/effect-ui-qt/commit/641ea130f0d5981cf27e637827102f34d3e94af8) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Use absolute GitHub URLs for images and repository links in `README.md` so they render on npmjs.com, and point `package.json`'s `homepage` to the documentation site.

## 0.2.1

### Patch Changes

- [#42](https://github.com/jpowersdev/effect-ui-qt/pull/42) [`7773808`](https://github.com/jpowersdev/effect-ui-qt/commit/7773808a2661b357ad3958c86bb4ff894035ceda) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Export `QtKeyboard.KeyName` and use it in `QtKeyboard.Binding`, `QtKeyboard.keyCode`, `QtPlay.pressKey`, `QtTest.MountedApp.pressKey`, and `TestQtEvents` for autocomplete on named special keys and function keys while still accepting any key string.

- [#42](https://github.com/jpowersdev/effect-ui-qt/pull/42) [`7cd3db9`](https://github.com/jpowersdev/effect-ui-qt/commit/7cd3db945ab126d2f40b8cf9d7f069b388626e64) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Load `@nodegui/nodegui` lazily when `QtHost` or `QtTest` runs so importing `@jpowersdev/effect-ui-qt` and `@jpowersdev/effect-ui-qt/testing` works out of the box under plain Node (such as `QtPlay` tests in standard Vitest without `qode`), and report a clear error if `QtHost` or `QtTest` is started under `node` instead of `qode`.

## 0.2.0

### Minor Changes

- [#40](https://github.com/jpowersdev/effect-ui-qt/pull/40) [`25c1b89`](https://github.com/jpowersdev/effect-ui-qt/commit/25c1b89f7ad5954f5c653d58f4bbd7e3e1871fb3) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Disambiguate public option and payload types: rename `QtCommand.FileDialogOptions` to `QtCommand.FilePickerOptions`, rename `QtSubscription.ClosePayload` to `QtSubscription.CloseRequestPayload`, and narrow `QtHot.reload`'s return type to `Promise<QtHot.ReloadOutcome>` (`Exclude<Outcome, "failed">`).

- [#40](https://github.com/jpowersdev/effect-ui-qt/pull/40) [`b0146db`](https://github.com/jpowersdev/effect-ui-qt/commit/b0146dbe9ed6933f1730bdb5c9f2e4e597b3d0df) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Make `QtHost` window listener lifetime and options explicit: replace `QtHost.windowServices` with scoped `QtHost.makeWindowServices` (detaching native listeners when its Scope closes), rename `QtHost.Root` to `QtHost.MainWindow` and `QtHost.MountOptions` to `QtHost.RunOptions`, and move `applicationStyleSheet` and `onOpen` off `WindowOptions` onto `LayerOptions` and `RunOptions` (and `QtTest.TestOptions.applicationStyleSheet`).

- [#40](https://github.com/jpowersdev/effect-ui-qt/pull/40) [`409307f`](https://github.com/jpowersdev/effect-ui-qt/commit/409307fb6ad944398b045bc5b83ce803cebb76cb) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Clean up the `Qt` vocabulary contracts: gate `VoidElement.title()` to `"group" | "tab" | "window" | "menu"` tags at compile time, remove the unsupported `activate` event from `tabs` (`EventsOf<"tabs">` and `QtPlay.activate`), remove the unused `Qt.SliderPayload` alias, and rename `trayIcon`'s `activated` event to `activate` for consistency with `list`, `table`, and `tree`.

## 0.1.12

### Patch Changes

- [#38](https://github.com/jpowersdev/effect-ui-qt/pull/38) [`0afc08f`](https://github.com/jpowersdev/effect-ui-qt/commit/0afc08ff930ca93b337a837a1b044d13adaf6db9) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Harden dialog, pointer, teardown, and style boundaries: scope dialog parenting per root window stack, short-circuit pre-aborted `AbortSignal` dialogs and settle `QMessageBox` on `Hide`, stop `click`/`drop` listeners from swallowing events after handler removal, clear `pendingRevert` and detached `QMenuBar` state on teardown, inline `WindowServicesOptions.onDialog`'s type, validate widget `id` selectors, non-`qss` style values, ISO dates, and tree node uniqueness/acyclicity, gate `QT_HOST_TRACE` on non-falsy values with redacted text lengths, and centralize NodeGui patch capability probes.

- [#38](https://github.com/jpowersdev/effect-ui-qt/pull/38) [`eddc3de`](https://github.com/jpowersdev/effect-ui-qt/commit/eddc3dea1b90adad9cca9e5f930d2fc828258535) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Fix three `QtHost` prop and style update bugs: invalidate the object-prop cache when a prop is removed so re-applying the same `options`, `style`, `items`, `rows`, `columns` or `nodes` succeeds; restore default Qt values when setter-backed props (`enabled`, `readOnly`, `placeholder`, `tooltip`, `step`, `prefix`, `suffix`, `wordWrap`) are omitted; and bypass NodeGui's `setInlineStyle` memoization after an `id` rename so painted inline styles keep matching the widget's new `objectName`.

- [#38](https://github.com/jpowersdev/effect-ui-qt/pull/38) [`d665574`](https://github.com/jpowersdev/effect-ui-qt/commit/d6655740a87f67fc2ae054fcfaeb2ae4369345ae) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Implement `Renderer.Host.visible` on `QtHost` and `QtPlay`, honor `drawn()` in `QtSubscription.shortcuts`, derive `editable` from `window.focusWidget()` on window key presses, wire `QtHost.layer` services before `show()`/`onOpen`, defer `QShortcut` deletion with `deleteLater()`, match `TestQtEvents` listener-unsubscribe parity in `QtHost`, and toggle checkable actions in `QtPlay.click`.

- [#38](https://github.com/jpowersdev/effect-ui-qt/pull/38) [`a196c31`](https://github.com/jpowersdev/effect-ui-qt/commit/a196c31acf5f76a8daa129eaa2d7fc6a6eb0488c) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Harden `QtHot.watch` (per-path watcher acquisition so partial failures don't leak, `FSWatcher` error listeners, serialized per-file reloads, post-close swap guards, skipping `node_modules`/dot-directories, and reporting `"restart"` on entry-module edits without re-executing `main.ts`), bound `QtKeyboard.keyName` (`<= 0x10FFFF`) and `keyCode` (`f1`–`f35` plus `0x...` hex round-tripping), tie `QtCommand` dialog schemas directly to `Qt`'s option interfaces, stamp `scripts/build-addon.mjs` with the patch hash and `QT_INSTALL_DIR`, and check `snprintf` bounds in `examples/desktop/packaging/launcher.c`.

## 0.1.11

### Patch Changes

- [#35](https://github.com/jpowersdev/effect-ui-qt/pull/35) [`f807db4`](https://github.com/jpowersdev/effect-ui-qt/commit/f807db490cb09c1e456ea0406084ff93576246fa) Thanks [@jpowersdev](https://github.com/jpowersdev)! - `QtCommand.scrollTo` and `QtCommand.scrollBy` take finite positions only (`Schema.Finite` in place of `Schema.Number`), since a scrollbar can't go to `NaN` or `Infinity`. The examples and docs use `Schema.Finite` for their numbers too.

- [#35](https://github.com/jpowersdev/effect-ui-qt/pull/35) [`a11ee3d`](https://github.com/jpowersdev/effect-ui-qt/commit/a11ee3ded9324e7c674851d56c888c109b979c21) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Stop exporting `internal/` modules. The package's `./*` export also matched `@jpowersdev/effect-ui-qt/internal/...`, so its internal modules could be imported as if they were public API. They no longer resolve.

## 0.1.10

### Patch Changes

- [#33](https://github.com/jpowersdev/effect-ui-qt/pull/33) [`996d6c6`](https://github.com/jpowersdev/effect-ui-qt/commit/996d6c62411704d60845d74572762358fd044013) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Keep the names styled widgets get apart across windows. The host names a styled widget without an `id` for its style to select on, and each window counted from 1, so two windows gave out the same names. A style selects any widget inside with its name, so a window inside another's styled widget could take on its style. One counter now serves every window, behind a prefix picked at random when the library loads, so a second copy of the library in the same process gives out other names.

## 0.1.9

### Patch Changes

- [#31](https://github.com/jpowersdev/effect-ui-qt/pull/31) [`d55cbb5`](https://github.com/jpowersdev/effect-ui-qt/commit/d55cbb5ffb1f4cba108ee74e5097998f2880fa44) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Style widgets faster. NodeGui scopes a widget's inline style to its object name, and names a widget that has none with a cuid2 id, which took about 85 µs per widget: most of what styling one cost. The host now names a styled widget without an `id` from a counter (`__style1`, `__style2`, …) before styling it. Mounting 2,000 styled widgets went from about 740 ms to about 430 ms. A widget's `id`, when it has one, is still its object name.

## 0.1.8

### Patch Changes

- [#29](https://github.com/jpowersdev/effect-ui-qt/pull/29) [`cad4bb2`](https://github.com/jpowersdev/effect-ui-qt/commit/cad4bb2eeaac9cea6265e504a95e24d60a98b357) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Let a push button take the height its style gives it. Qt holds a `QPushButton` to the height it prefers, whatever the layout gives it, so a button's `height`, `minHeight`, `maxHeight`, `flex` in a column, or absolute `top` and `bottom` did nothing. The host now lets a button styled to a height take it. Other buttons keep Qt's sizing, so a button beside a taller widget in a row still doesn't stretch to it.

- [#30](https://github.com/jpowersdev/effect-ui-qt/pull/30) [`86dd335`](https://github.com/jpowersdev/effect-ui-qt/commit/86dd33591c1be9f5b5e79eda00dd608fe17adc8d) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Let a single-line field take the height its style gives it. Like a push button, Qt holds an `input`, `select`, `spinBox` or `dateInput` to the height it prefers, whatever the layout gives it, so a styled `height` did nothing: an `input` styled to 50 stayed 25. These now take a styled height the way buttons do, and keep Qt's sizing otherwise.

- [#26](https://github.com/jpowersdev/effect-ui-qt/pull/26) [`412de1f`](https://github.com/jpowersdev/effect-ui-qt/commit/412de1f6ac76d5780899d5a0685dc31e46eff9b1) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Lay out a hidden subtree again when it's shown. A view hidden with `visible(false)` inside another hidden view could come back blank: Yoga sizes everything under a `display: none` view at zero, a layout that ran there in the meantime set its children to zero, and the views in between came back at their old size, so nothing laid them out again. The host now notes a change under a hidden view and, when that view is shown, runs the layouts below it again. A view hidden and shown with nothing changed under it costs nothing extra.

- [#28](https://github.com/jpowersdev/effect-ui-qt/pull/28) [`fc75582`](https://github.com/jpowersdev/effect-ui-qt/commit/fc75582a919f0c8b6f456efe949898c66f84bfb4) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Give back the room of a border a widget's style no longer has. NodeGui turns a stylesheet's `border`, `border-width`, `border-top`, `padding`, `min-width` and similar declarations, including those in `qss`, into Yoga properties that Qt sets when it polishes the widget and never unsets. So when a widget was restyled without its border, the border's room stayed in the layout, and its content stayed inset. The host now unsets each of these the new stylesheet drops, and leaves alone those it still sets, for Qt to apply. A widget no longer needs a `0px` border to give the room back.

## 0.1.7

### Patch Changes

- [#24](https://github.com/jpowersdev/effect-ui-qt/pull/24) [`317dd37`](https://github.com/jpowersdev/effect-ui-qt/commit/317dd37ce310df2e886af7010bbec2de718bed59) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Stop screens flickering as they change. NodeGui's `FlexLayout` lays out on a 10ms timer, so after every update each level of nesting moved into place a tick after its parent, and Qt painted the steps in between: new widgets at their default place, then moved, with the background showing through. The NodeGui patch now lays out at once, and a scroll view fits its content to a resized viewport straight away instead of on Qt's next pass. Apps that use the patch need to copy the new patch file and rebuild NodeGui's add-on.

- [#24](https://github.com/jpowersdev/effect-ui-qt/pull/24) [`85c0793`](https://github.com/jpowersdev/effect-ui-qt/commit/85c07931588180e67284cbd1dcc0fc981febfa20) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Resize a widget when its content changes. NodeGui's `FlexLayout` measured each widget once and kept that size, so a label whose text changed, such as a badge going from "Everything" to "Dates", stayed the size of its first text. The NodeGui patch now measures a widget again when Qt says its size hint changed, and passes the change on to the layouts around it. Apps that use the patch need to copy the new patch file and rebuild NodeGui's add-on.

- [#24](https://github.com/jpowersdev/effect-ui-qt/pull/24) [`4ec17b0`](https://github.com/jpowersdev/effect-ui-qt/commit/4ec17b0410ebb0590cb278fc51bc51aa86dccae5) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Fit a scroll view's content beside a scrollbar that appears. When content grew long enough to scroll, the scrollbar it brought narrowed the viewport without resizing the scroll view, so the host never fitted the content again, and it stayed a scrollbar's width too wide, cut off at the right. The NodeGui patch now passes a viewport's resize on to its scroll view, which fits the content as it does on any resize. Apps that use the patch need to copy the new patch file and rebuild NodeGui's add-on.

- [#24](https://github.com/jpowersdev/effect-ui-qt/pull/24) [`3df26c5`](https://github.com/jpowersdev/effect-ui-qt/commit/3df26c5609d3d1be18e5ea64ac265b1ff4920a87) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Fit wrapped text to its height. NodeGui's `FlexLayout` measured every widget by its size hint alone, so a word-wrapped label guessed where its lines would break and usually came out taller than its text, more so when selectable, with the extra showing as space above and below it. The NodeGui patch now measures text that wraps at the width it gets. Apps that use the patch need to copy the new patch file and rebuild NodeGui's add-on.

## 0.1.6

### Patch Changes

- [#22](https://github.com/jpowersdev/effect-ui-qt/pull/22) [`e0a1fdc`](https://github.com/jpowersdev/effect-ui-qt/commit/e0a1fdc356647046d4de1155ab660a6962908adb) Thanks [@jpowersdev](https://github.com/jpowersdev)! - The README and Getting started give Linux's real minimum: x86_64 with glibc 2.38 or later (Ubuntu 24.04, Debian 13, Fedora 39), which NodeGui's prebuilt qode and add-on need. Older systems such as Ubuntu 22.04 and Debian 12 can install them but not run them.

## 0.1.5

### Patch Changes

- [#17](https://github.com/jpowersdev/effect-ui-qt/pull/17) [`bb0d342`](https://github.com/jpowersdev/effect-ui-qt/commit/bb0d342981376a6deaaced61c12e38ed85c120ef) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Every public export is documented the way Effect documents its own API: what it does, when to use it, details and gotchas, runnable examples, and `@category`, `@stability` and `@since` tags. Editors show the new docs on hover.

- [#20](https://github.com/jpowersdev/effect-ui-qt/pull/20) [`4378ae6`](https://github.com/jpowersdev/effect-ui-qt/commit/4378ae64578bfe8b317d4a4edf65b45328147a2f) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Fix a crash when an event's handler removes the widget the event was sent to, such as a click on a tab that swaps the layout, or a button its click replaces. The host deleted a removed widget while Qt was still delivering the event to it. It now takes the widget off the screen at once and deletes it with Qt's `deleteLater`, and events that reach it in between reach no handler.

- [#20](https://github.com/jpowersdev/effect-ui-qt/pull/20) [`4378ae6`](https://github.com/jpowersdev/effect-ui-qt/commit/4378ae64578bfe8b317d4a4edf65b45328147a2f) Thanks [@jpowersdev](https://github.com/jpowersdev)! - `QtHost.openWindow` (and so `QtHost.run` and `QtHost.layer`) now deletes its window when its Scope closes, where it only closed it. A test that mounts with `QtTest.mount` no longer leaves a hidden window behind.

- [#18](https://github.com/jpowersdev/effect-ui-qt/pull/18) [`cd7dc30`](https://github.com/jpowersdev/effect-ui-qt/commit/cd7dc30c270942cf16b7c02ed300889d26cd4123) Thanks [@jpowersdev](https://github.com/jpowersdev)! - The docs have a site, https://jpowersdev.github.io/effect-ui-qt/, with code-first guides and an API reference generated from the JSDoc. The README is now a short front page that links to it, and its quick start covers pnpm, which needs NodeGui's install scripts allowed. Working on the repository, including the NodeGui patch, is in CONTRIBUTING.md.

## 0.1.4

### Patch Changes

- [#15](https://github.com/jpowersdev/effect-ui-qt/pull/15) [`a30503e`](https://github.com/jpowersdev/effect-ui-qt/commit/a30503e8afd3250d10b20a2a845dc13a862239d3) Thanks [@jpowersdev](https://github.com/jpowersdev)! - The README's quick start says what each system needs: nothing beyond Node.js and npm on macOS and Windows, and a few system libraries on Debian or Ubuntu. Its development setup now covers macOS, with or without Nix.

## 0.1.3

### Patch Changes

- [#12](https://github.com/jpowersdev/effect-ui-qt/pull/12) [`19edad5`](https://github.com/jpowersdev/effect-ui-qt/commit/19edad57ad372197b911f1515871957833b3b198) Thanks [@jpowersdev](https://github.com/jpowersdev)! - The README no longer calls the package experimental: it works, and its API follows Effect UI's, which is still unstable. The logo and the pictures are redrawn.

## 0.1.2

### Patch Changes

- [#5](https://github.com/jpowersdev/effect-ui-qt/pull/5) [`9565d10`](https://github.com/jpowersdev/effect-ui-qt/commit/9565d1011317ef6c88abe07c1579803a047d94a4) Thanks [@jpowersdev](https://github.com/jpowersdev)! - The README is rewritten as the package's front page: what the host is for, a quick start, the examples, and which systems CI covers (Linux, macOS and Windows). The package has a new logo.

## 0.1.1

### Patch Changes

- [#3](https://github.com/jpowersdev/effect-ui-qt/pull/3) [`de14f47`](https://github.com/jpowersdev/effect-ui-qt/commit/de14f47fbd0bf97849bc3a45fbf5c4bac2f233c8) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Hot reload now swaps a module that exports Schemas, constants or refs beside its components, instead of always asking for a restart. The watcher also skips editors' temporary files (names starting with a dot) and files deleted before the reload, which used to log a module-not-found error.
