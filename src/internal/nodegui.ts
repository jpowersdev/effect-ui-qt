/**
 * Lazy loader and runtime probes for `@nodegui/nodegui`.
 *
 * Deferring the native addon load until `QtHost` or `QtTest` actually runs
 * lets `@jpowersdev/effect-ui-qt` and `@jpowersdev/effect-ui-qt/testing` be
 * imported under plain `node` (for example, `vitest` running `QtPlay` tests)
 * without requiring `qode`.
 */
import type * as NG from "@nodegui/nodegui"
import * as Effect from "effect/Effect"
import * as Str from "effect/String"
import * as NodeModule from "node:module"

export type NodeGui = typeof NG

let cached: NodeGui | undefined

const wrapLoadError = (error: unknown): Error => {
  const message = error instanceof Error ? error.message : String(error)
  if (Str.includes(message, "qode_argv") || Str.includes(message, "ERR_DLOPEN_FAILED")) {
    return new Error(
      "@jpowersdev/effect-ui-qt: QtHost and QtTest require qode (start with `npx qode ...`), not node. For Qt-free tests under node, use QtPlay.",
      { cause: error }
    )
  }
  return error instanceof Error ? error : new Error(message, { cause: error })
}

/** Whether `@nodegui/nodegui` has been loaded in this process. */
export const isLoaded = (): boolean => cached !== undefined

/** Loads `@nodegui/nodegui` once via static `import()` (bundler-friendly). */
export const loadNodeGui: Effect.Effect<NodeGui> = Effect.suspend(() =>
  cached !== undefined
    ? Effect.succeed(cached)
    : Effect.promise(() =>
      import("@nodegui/nodegui").then(
        (mod) => (cached = mod),
        (error) => {
          throw wrapLoadError(error)
        }
      )
    )
)

/**
 * Returns the loaded `@nodegui/nodegui` module synchronously, falling back to
 * `createRequire` if a synchronous entrypoint such as `QtHost.makeHost` was
 * called before `loadNodeGui`.
 */
export const nodegui = (): NodeGui => {
  if (cached !== undefined) return cached
  try {
    cached = NodeModule.createRequire(import.meta.url)("@nodegui/nodegui") as NodeGui
    return cached
  } catch (error) {
    throw wrapLoadError(error)
  }
}

/**
 * Whether a NodeGui wrapper still points to a live Qt object. NodeGui clears
 * `.native` once Qt deletes the underlying `QObject`.
 */
export const isAlive = (node: object): boolean => (node as { native?: unknown }).native != null

// NodeGui widgets inherit `QWidget` before `NodeWidget` (`FlexItem`), so C++
// runs `~FlexItem()` — freeing the widget's Yoga node — before `~QWidget()`
// deletes its `FlexLayout`, whose `~FlexLayout()` still reads and mutates that
// Yoga node. Deleting the layout while the widget is alive avoids the
// use-after-free (and stops stock NodeGui's 10ms layout timer) and clears the
// widget's layout pointer so `~QWidget()` skips it.
const flexLayouts = new WeakMap<NG.QWidget, NG.FlexLayout>()

/** Attaches a tracked `FlexLayout` to `widget`. */
export const attachFlexLayout = <W extends NG.QWidget>(widget: W): W => {
  const { FlexLayout } = nodegui()
  const layout = new FlexLayout()
  widget.setLayout(layout)
  flexLayouts.set(widget, layout)
  return widget
}

/** Deletes a widget's tracked `FlexLayout` while its Yoga node is still alive. */
export const releaseFlexLayout = (widget: NG.QWidget): void => {
  const layout = flexLayouts.get(widget)
  if (layout === undefined) return
  flexLayouts.delete(widget)
  if (isAlive(layout)) layout.delete()
}

/** Whether the NodeGui patch's `QWidget.simulate` test helper is present. */
export const hasSimulate = (): boolean =>
  typeof (nodegui().QWidget.prototype as { simulate?: unknown }).simulate === "function"

/** Whether the NodeGui patch's `QPlainTextEdit.cursorPosition` binding is present. */
export const hasTextCursor = (): boolean =>
  typeof (nodegui().QPlainTextEdit.prototype as { cursorPosition?: unknown }).cursorPosition === "function"

/** Whether the NodeGui patch's `QAction.trigger` binding is present. */
export const hasActionTrigger = (): boolean =>
  typeof (nodegui().QAction.prototype as { trigger?: unknown }).trigger === "function"

/**
 * Whether NodeGui transfers `QTreeWidgetItem` / `QTableWidgetItem` ownership
 * to Qt when attached to a view. All patch hunks ship together in
 * `patches/@nodegui__nodegui.patch`; probe `QPlainTextEdit.cursorPosition`
 * (a runtime patch hunk rather than a test-only one) so dropping `simulate`
 * doesn't silently break item ownership.
 */
export const hasItemOwnership = (): boolean => hasTextCursor()
