/**
 * Tracks a root mount's windows (its main window and any `window` elements) in
 * activation order, so a dialog opens over the window the user is in without
 * crossing into another mounted root.
 */
import type { QMainWindow } from "@nodegui/nodegui"
import { isAlive } from "./nodegui.ts"

export interface WindowStack {
  /** `window` was shown or activated: it's now on top. */
  readonly raise: (window: QMainWindow) => void
  /** `window` was hidden, closed or freed. */
  readonly drop: (window: QMainWindow) => void
  /** The topmost live, visible window in this root, else `fallback`. */
  readonly top: (fallback: QMainWindow) => QMainWindow
}

export const makeWindowStack = (): WindowStack => {
  const order: Array<QMainWindow> = []
  const drop = (window: QMainWindow): void => {
    const index = order.indexOf(window)
    if (index >= 0) order.splice(index, 1)
  }
  return {
    raise: (window) => {
      drop(window)
      order.push(window)
    },
    drop,
    top: (fallback) => {
      for (let i = order.length - 1; i >= 0; i--) {
        const win = order[i]!
        if (!isAlive(win)) {
          order.splice(i, 1)
          continue
        }
        if (win.isVisible()) return win
      }
      return fallback
    }
  }
}
