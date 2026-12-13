/**
 * File dialogs and message boxes, shown window-modal with `open()` so the app
 * keeps running, and closed if the Command that asked is interrupted. On
 * Plasma, Qt shows KDE's own file dialog.
 */
import type { QDialog, QPushButton, QWidget } from "@nodegui/nodegui"
import * as Arr from "effect/Array"
import type * as Qt from "../Qt.ts"
import { isAlive, nodegui } from "./nodegui.ts"

// QFileDialog::FileMode, QFileDialog::AcceptMode, QFileDialog::ShowDirsOnly.
const fileModes: Readonly<Record<Qt.FileDialogMode, number>> = { save: 0, open: 1, directory: 2, openMany: 3 }
const ShowDirsOnly = 1

// QMessageBox::Icon.
const icons: Readonly<Record<Qt.MessageBoxIcon, number>> = {
  none: 0,
  information: 1,
  warning: 2,
  critical: 3,
  question: 4
}

// QMessageBox::ButtonRole, as Qt numbers them (NodeGui's enum is off by one).
const AcceptRole = 0
const RejectRole = 1
const ActionRole = 3

const buttons = new WeakMap<QDialog, ReadonlyArray<QPushButton>>()
const open = new WeakSet<QDialog>()

/** Whether a dialog a Command opened is still open. */
export const isOpen = (dialog: QDialog): boolean => open.has(dialog)

/** A message box's buttons, in order: for a test to click one. */
export const buttonsOf = (dialog: QDialog): ReadonlyArray<QPushButton> => buttons.get(dialog) ?? []

export type OnDialog = (dialog: QDialog) => void

export const fileDialog = (
  parent: QWidget,
  options: Qt.FileDialogOptions,
  signal: AbortSignal,
  onDialog?: OnDialog
): Promise<ReadonlyArray<string>> => {
  if (signal.aborted) return Promise.resolve([])
  const { QFileDialog, WidgetEventTypes } = nodegui()
  // oxlint-disable-next-line effecttsgo/new-promise -- Qt.Host's dialogs return a Promise; this settles it from Qt's signals
  return new Promise((resolve) => {
    const dialog = new QFileDialog(parent, options.title ?? "", options.directory ?? "", options.filter ?? "")
    dialog.setFileMode(fileModes[options.mode])
    dialog.setAcceptMode(options.mode === "save" ? 1 : 0)
    if (options.mode === "directory") dialog.setOption(ShowDirsOnly, true)
    if (options.defaultSuffix !== undefined) dialog.setDefaultSuffix(options.defaultSuffix)
    // NodeGui doesn't forward QDialog's `finished`. Accepting emits
    // `filesSelected` before the dialog hides; any other close only hides it.
    let settled = false
    const settle = (paths: ReadonlyArray<string>) => {
      if (settled) return
      settled = true
      open.delete(dialog)
      signal.removeEventListener("abort", abort)
      resolve(paths)
      // oxlint-disable-next-line effecttsgo/global-timers -- deletes the dialog once Qt has finished delivering its signal, outside any fiber
      setTimeout(() => {
        if (isAlive(dialog)) dialog.delete()
      }, 0)
    }
    const abort = () => {
      settle([])
      if (isAlive(dialog)) dialog.reject()
    }
    dialog.addEventListener("filesSelected", (paths: ReadonlyArray<string>) => settle(paths))
    dialog.addEventListener(WidgetEventTypes.Hide, () => settle([]))
    dialog.addEventListener(
      "finished",
      (result: number) => settle(result === 1 && isAlive(dialog) ? dialog.selectedFiles() : [])
    )
    signal.addEventListener("abort", abort)
    open.add(dialog)
    dialog.open()
    onDialog?.(dialog)
  })
}

export const messageBox = (
  parent: QWidget,
  options: Qt.MessageBoxOptions,
  signal: AbortSignal,
  onDialog?: OnDialog
): Promise<number | undefined> => {
  if (signal.aborted) return Promise.resolve(undefined)
  const { QMessageBox, QPushButton, WidgetEventTypes } = nodegui()
  // oxlint-disable-next-line effecttsgo/new-promise -- Qt.Host's dialogs return a Promise; this settles it from Qt's signals
  return new Promise((resolve) => {
    const box = new QMessageBox(parent)
    box.setText(options.text)
    if (options.title !== undefined) box.setWindowTitle(options.title)
    if (options.detail !== undefined) box.setInformativeText(options.detail)
    box.setProperty("icon", icons[options.icon ?? "none"])
    // NodeGui doesn't forward QMessageBox's `finished`, so a button's click
    // settles it. Qt routes Escape and the close button to the cancel button.
    let settled = false
    const settle = (choice: number | undefined) => {
      if (settled) return
      settled = true
      open.delete(box)
      signal.removeEventListener("abort", abort)
      resolve(choice)
      // oxlint-disable-next-line effecttsgo/global-timers -- deletes the box once Qt has finished delivering its signal, outside any fiber
      setTimeout(() => {
        if (isAlive(box)) box.delete()
      }, 0)
    }
    const abort = () => {
      settle(undefined)
      if (isAlive(box)) box.done(0)
    }
    const made = Arr.map(options.buttons, (label, i) => {
      const button = new QPushButton()
      button.setText(label)
      // The first accepts (Enter); with two or more, the last cancels (Escape).
      const role = i === 0 ? AcceptRole : i === options.buttons.length - 1 ? RejectRole : ActionRole
      box.addButton(button, role)
      button.addEventListener("clicked", () => settle(i))
      return button
    })
    buttons.set(box, made)
    box.addEventListener(WidgetEventTypes.Hide, () => settle(undefined))
    box.addEventListener("finished", () => settle(undefined))
    signal.addEventListener("abort", abort)
    open.add(box)
    box.open()
    onDialog?.(box)
  })
}
