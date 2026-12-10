# @jpowersdev/effect-ui-qt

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
