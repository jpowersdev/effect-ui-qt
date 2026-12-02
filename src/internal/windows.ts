/**
 * The app's windows in the order they were last shown or activated, so a
 * dialog opens over the window the user is in: a `window` element's, not
 * always the main one.
 */
import type { QMainWindow } from "@nodegui/nodegui"

const order: Array<QMainWindow> = []

/** `window` was shown or activated: it's now on top. */
export const raise = (window: QMainWindow): void => {
  drop(window)
  order.push(window)
}

/** `window` was hidden, closed or freed. */
export const drop = (window: QMainWindow): void => {
  const index = order.indexOf(window)
  if (index >= 0) order.splice(index, 1)
}

/** The topmost visible window, else `fallback`. */
export const top = (fallback: QMainWindow): QMainWindow => {
  for (let i = order.length - 1; i >= 0; i--) {
    if (order[i]!.isVisible()) return order[i]!
  }
  return fallback
}
