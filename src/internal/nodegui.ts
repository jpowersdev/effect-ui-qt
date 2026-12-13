/**
 * Runtime probes for `@nodegui/nodegui` objects and the optional methods added
 * by `patches/@nodegui__nodegui.patch`.
 */
import { QAction, QPlainTextEdit, QWidget } from "@nodegui/nodegui"

/**
 * Whether a NodeGui wrapper still points to a live Qt object. NodeGui clears
 * `.native` once Qt deletes the underlying `QObject`.
 */
export const isAlive = (node: object): boolean => (node as { native?: unknown }).native != null

/** Whether the NodeGui patch's `QWidget.simulate` test helper is present. */
export const hasSimulate = typeof (QWidget.prototype as { simulate?: unknown }).simulate === "function"

/** Whether the NodeGui patch's `QPlainTextEdit.cursorPosition` binding is present. */
export const hasTextCursor = typeof (QPlainTextEdit.prototype as { cursorPosition?: unknown }).cursorPosition ===
  "function"

/** Whether the NodeGui patch's `QAction.trigger` binding is present. */
export const hasActionTrigger = typeof (QAction.prototype as { trigger?: unknown }).trigger === "function"

/**
 * Whether NodeGui transfers `QTreeWidgetItem` / `QTableWidgetItem` ownership
 * to Qt when attached to a view. All patch hunks ship together in
 * `patches/@nodegui__nodegui.patch`; probe `QPlainTextEdit.cursorPosition`
 * (a runtime patch hunk rather than a test-only one) so dropping `simulate`
 * doesn't silently break item ownership.
 */
export const hasItemOwnership = hasTextCursor
