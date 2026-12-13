/**
 * Imperative Commands for the Qt host: `focus`, `blur`, `scrollTo`,
 * `scrollBy` and `measure` on widgets named by refs, `writeClipboardText` and
 * `readClipboardText`, `quit`, and the desktop's dialogs (`openFile`,
 * `openFiles`, `saveFile`, `chooseDirectory` and `messageBox`).
 *
 * Commands run through `Qt.Host` and `Renderer.Refs`, both framework
 * services, so issuing them from a component's `update` adds no requirements
 * to it. `QtHost` provides the real host; `TestQtEvents.layer` provides one
 * that records what was asked of it.
 *
 * @stability experimental
 * @since 0.1.0
 */
import type * as NG from "@nodegui/nodegui"
import type * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import * as Command from "effect/ui/Command"
import * as Component from "effect/ui/Component"
import * as Renderer from "effect/ui/Renderer"
import * as Qt from "./Qt.ts"

/**
 * Result of ref Commands that perform an action: whether the ref named a
 * mounted widget, so the action ran.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface Found {
  readonly found: boolean
}

const ScrollPositionSchema = Schema.Union([Schema.Finite, Schema.Struct({ x: Schema.Finite, y: Schema.Finite })])

const ClipboardModeSchema = Schema.Literals(["clipboard", "selection"])

const withNode = <N, A>(
  ref: Renderer.Ref<N>,
  f: (host: Context.Service.Shape<typeof Qt.Host>, node: N) => A
): Effect.Effect<Option.Option<A>, never, Renderer.Refs | Qt.Host> =>
  Renderer.Refs.use((refs) =>
    Effect.flatMap(refs.lookup(ref), (node) =>
      Option.isNone(node)
        ? Effect.succeedNone
        : Qt.Host.useSync((host) => Option.some(f(host, node.value))))
  )

const found = <N>(
  ref: Renderer.Ref<N>,
  f: (host: Context.Service.Shape<typeof Qt.Host>, node: N) => void
): Effect.Effect<Found, never, Renderer.Refs | Qt.Host> =>
  Effect.map(withNode(ref, f), (done): Found => ({ found: Option.isSome(done) }))

/**
 * The Command definition behind {@link focus}.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const Focus: Command.Factory<{ readonly ref: Renderer.Ref<any> }, Found> = Command.make(
  "QtCommand.focus",
  { args: { ref: Renderer.Ref } },
  ({ ref }) => found(ref, (host, node) => host.focus(node as NG.QWidget))
)

/**
 * The Command definition behind {@link blur}.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const Blur: Command.Factory<{ readonly ref: Renderer.Ref<any> }, Found> = Command.make(
  "QtCommand.blur",
  { args: { ref: Renderer.Ref } },
  ({ ref }) => found(ref, (host, node) => host.blur(node as NG.QWidget))
)

/**
 * The Command definition behind {@link scrollTo}.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const ScrollTo: Command.Factory<
  { readonly ref: Renderer.Ref<any>; readonly position: Qt.ScrollPosition },
  Found
> = Command.make(
  "QtCommand.scrollTo",
  { args: { ref: Renderer.Ref, position: ScrollPositionSchema } },
  ({ position, ref }) => found(ref, (host, node) => host.scrollTo(node as NG.QScrollArea, position))
)

/**
 * The Command definition behind {@link scrollBy}.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const ScrollBy: Command.Factory<
  { readonly ref: Renderer.Ref<any>; readonly delta: Qt.ScrollPosition },
  Found
> = Command.make(
  "QtCommand.scrollBy",
  { args: { ref: Renderer.Ref, delta: ScrollPositionSchema } },
  ({ delta, ref }) => found(ref, (host, node) => host.scrollBy(node as NG.QScrollArea, delta))
)

/**
 * The Command definition behind {@link measure}.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const Measure: Command.Factory<{ readonly ref: Renderer.Ref<any> }, Option.Option<Qt.Rect>> = Command.make(
  "QtCommand.measure",
  { args: { ref: Renderer.Ref } },
  ({ ref }) => withNode(ref, (host, node) => host.measure(node as NG.QWidget))
)

/**
 * The Command definition behind {@link quit}.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const Quit: Command.Factory<{}, Component.Noop> = Command.make(
  "QtCommand.quit",
  { args: {} },
  () =>
    Qt.Host.useSync((host) => {
      host.quit()
      return Component.noop
    })
)

/**
 * The Command definition behind {@link writeClipboardText}.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const WriteClipboardText: Command.Factory<
  { readonly text: string; readonly mode: Qt.ClipboardMode },
  Component.Noop
> = Command.make(
  "QtCommand.writeClipboardText",
  { args: { text: Schema.String, mode: ClipboardModeSchema } },
  ({ mode, text }) =>
    Qt.Host.useSync((host) => {
      host.writeClipboard(text, mode)
      return Component.noop
    })
)

/**
 * The Command definition behind {@link readClipboardText}.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const ReadClipboardText: Command.Factory<{ readonly mode: Qt.ClipboardMode }, string> = Command.make(
  "QtCommand.readClipboardText",
  { args: { mode: ClipboardModeSchema } },
  ({ mode }) => Qt.Host.useSync((host) => host.readClipboard(mode))
)

/**
 * Gives keyboard focus to the widget named by `ref`. `found` is `false` when
 * the ref names no mounted widget, and nothing happens.
 *
 * **Example** (Focusing a field from a shortcut)
 *
 * ```ts
 * const draftRef = Qt.ref("draft", "input")
 *
 * // In `update`, with `h.input.ref(draftRef)` in the view:
 * PressedFocusDraft: ($) => $.run(QtCommand.focus(draftRef, ({ found }) => Msg.Focused({ found })))
 * ```
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const focus = <N extends NG.QWidget, Msg>(
  ref: Renderer.Ref<N>,
  f: (result: Found) => Msg
): Command.Mapped<Command.Issued<Found, never, Found, "Effect">, Msg> => Command.map(Focus.make({ ref }), f)

/**
 * Takes keyboard focus from the widget named by `ref`. `found` is `false`
 * when the ref names no mounted widget.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const blur = <N extends NG.QWidget, Msg>(
  ref: Renderer.Ref<N>,
  f: (result: Found) => Msg
): Command.Mapped<Command.Issued<Found, never, Found, "Effect">, Msg> => Command.map(Blur.make({ ref }), f)

/**
 * Scrolls the `scrollView` named by `ref` to `position`, in pixels. A number
 * sets the vertical position only; `{ x, y }` sets both.
 *
 * **Gotchas**
 *
 * Qt clamps the position to the scroll range, so a large number such as
 * `1_000_000` scrolls to the end.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const scrollTo = <N extends NG.QScrollArea, Msg>(
  ref: Renderer.Ref<N>,
  position: Qt.ScrollPosition,
  f: (result: Found) => Msg
): Command.Mapped<Command.Issued<Found, never, Found, "Effect">, Msg> =>
  Command.map(ScrollTo.make({ ref, position }), f)

/**
 * Scrolls the `scrollView` named by `ref` by `delta`, in pixels. A number
 * scrolls vertically only; `{ x, y }` scrolls both ways.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const scrollBy = <N extends NG.QScrollArea, Msg>(
  ref: Renderer.Ref<N>,
  delta: Qt.ScrollPosition,
  f: (result: Found) => Msg
): Command.Mapped<Command.Issued<Found, never, Found, "Effect">, Msg> => Command.map(ScrollBy.make({ ref, delta }), f)

/**
 * Measures the widget named by `ref`: its bounds in pixels, relative to the
 * window's content. `Option.none()` when the ref names no mounted widget.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const measure = <N extends NG.QWidget, Msg>(
  ref: Renderer.Ref<N>,
  f: (rect: Option.Option<Qt.Rect>) => Msg
): Command.Mapped<
  Command.Issued<Option.Option<Qt.Rect>, never, Option.Option<Qt.Rect>, "Effect">,
  Msg
> => Command.map(Measure.make({ ref }), f)

/**
 * Closes the window, ending `QtHost.run`. Unlike the user closing it, this
 * doesn't ask `QtSubscription.onCloseRequested`, so it can't be refused.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const quit = (): Command.Issued<Component.Noop, never, Component.Noop, "Effect"> => Quit.make({})

/**
 * Puts `text` on the clipboard, or on the primary selection with
 * `mode: "selection"`.
 *
 * **Gotchas**
 *
 * The primary selection exists only on X11 and Wayland. Elsewhere Qt ignores
 * a write to it.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const writeClipboardText = (
  text: string,
  mode: Qt.ClipboardMode = "clipboard"
): Command.Issued<Component.Noop, never, Component.Noop, "Effect"> => WriteClipboardText.make({ text, mode })

/**
 * Reads the clipboard's text, or the primary selection's with
 * `mode: "selection"`. The text is empty when the clipboard holds none.
 *
 * **Gotchas**
 *
 * The primary selection exists only on X11 and Wayland. Elsewhere reading it
 * gives an empty string.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const readClipboardText = <Msg>(
  f: (text: string) => Msg,
  mode: Qt.ClipboardMode = "clipboard"
): Command.Mapped<Command.Issued<string, never, string, "Effect">, Msg> =>
  Command.map(ReadClipboardText.make({ mode }), f)

// ---------------------------------------------------------------------------
// Dialogs
// ---------------------------------------------------------------------------

/**
 * Options for {@link openFile}, {@link openFiles}, {@link saveFile} and
 * {@link chooseDirectory}.
 *
 * @stability experimental
 * @category models
 * @since 0.2.0
 */
export interface FilePickerOptions {
  readonly title?: string | undefined
  /** The directory, or file, it starts at. */
  readonly directory?: string | undefined
  /** Qt name filters, such as `"Images (*.png *.jpg);;All files (*)"`. */
  readonly filter?: string | undefined
}

const optionalString = Schema.UndefinedOr(Schema.String).pipe(Schema.optionalKey)

const FileDialogSchema: Schema.Schema<Qt.FileDialogOptions> = Schema.Struct({
  mode: Schema.Literals(["open", "openMany", "save", "directory"]),
  title: optionalString,
  directory: optionalString,
  filter: optionalString,
  defaultSuffix: optionalString
})

/**
 * The Command definition behind {@link openFile}, {@link openFiles},
 * {@link saveFile} and {@link chooseDirectory}. Resolves with the chosen
 * paths, empty when the user cancels.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const FileDialog: Command.Factory<{ readonly options: Qt.FileDialogOptions }, ReadonlyArray<string>> = Command
  .make(
    "QtCommand.fileDialog",
    { args: { options: FileDialogSchema } },
    ({ options }) => Qt.Host.use((host) => Effect.promise((signal) => host.fileDialog(options, signal)))
  )

const MessageBoxSchema: Schema.Schema<Qt.MessageBoxOptions> = Schema.Struct({
  text: Schema.String,
  title: optionalString,
  detail: optionalString,
  icon: Schema.Literals(["none", "information", "warning", "critical", "question"]).pipe(
    Schema.UndefinedOr,
    Schema.optionalKey
  ),
  buttons: Schema.Array(Schema.String)
})

/**
 * The Command definition behind {@link messageBox}. Resolves with the clicked
 * button's index, or `Option.none()` when the box closed without one.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const MessageBox: Command.Factory<{ readonly options: Qt.MessageBoxOptions }, Option.Option<number>> = Command
  .make(
    "QtCommand.messageBox",
    { args: { options: MessageBoxSchema } },
    ({ options }) =>
      Qt.Host.use((host) =>
        Effect.map(Effect.promise((signal) => host.messageBox(options, signal)), Option.fromUndefinedOr)
      )
  )

const first = (paths: ReadonlyArray<string>): Option.Option<string> => Option.fromUndefinedOr(paths[0])

/**
 * Shows the desktop's file dialog to choose one existing file to open. The
 * path is `Option.none()` when the user cancels.
 *
 * **Details**
 *
 * The dialog opens over the window the user is in: a `window` element's, or
 * the main one. Interrupting the Command closes the dialog.
 *
 * **Example** (Opening a JSON file)
 *
 * ```ts
 * QtCommand.openFile(
 *   (path) => Option.match(path, { onNone: () => Msg.Cancelled(), onSome: (path) => Msg.Chose({ path }) }),
 *   { title: "Open notes", filter: "JSON (*.json);;All files (*)" }
 * )
 * ```
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const openFile = <Msg>(
  f: (path: Option.Option<string>) => Msg,
  options?: FilePickerOptions
): Command.Mapped<Command.Issued<ReadonlyArray<string>, never, ReadonlyArray<string>, "Effect">, Msg> =>
  Command.map(FileDialog.make({ options: { ...options, mode: "open" } }), (paths) => f(first(paths)))

/**
 * Shows the desktop's file dialog to choose one or more existing files to
 * open. The paths are empty when the user cancels. Interrupting the Command
 * closes the dialog.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const openFiles = <Msg>(
  f: (paths: ReadonlyArray<string>) => Msg,
  options?: FilePickerOptions
): Command.Mapped<Command.Issued<ReadonlyArray<string>, never, ReadonlyArray<string>, "Effect">, Msg> =>
  Command.map(FileDialog.make({ options: { ...options, mode: "openMany" } }), f)

/**
 * Shows the desktop's file dialog to choose where to save a file. The path
 * is `Option.none()` when the user cancels.
 *
 * **Details**
 *
 * The dialog asks before replacing an existing file. `defaultSuffix`, such as
 * `"json"`, is added when the user types a name without one. Interrupting the
 * Command closes the dialog.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const saveFile = <Msg>(
  f: (path: Option.Option<string>) => Msg,
  options?: FilePickerOptions & { readonly defaultSuffix?: string | undefined }
): Command.Mapped<Command.Issued<ReadonlyArray<string>, never, ReadonlyArray<string>, "Effect">, Msg> =>
  Command.map(FileDialog.make({ options: { ...options, mode: "save" } }), (paths) => f(first(paths)))

/**
 * Shows the desktop's file dialog to choose a directory. The path is
 * `Option.none()` when the user cancels. Interrupting the Command closes the
 * dialog.
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const chooseDirectory = <Msg>(
  f: (path: Option.Option<string>) => Msg,
  options?: FilePickerOptions
): Command.Mapped<Command.Issued<ReadonlyArray<string>, never, ReadonlyArray<string>, "Effect">, Msg> =>
  Command.map(FileDialog.make({ options: { ...options, mode: "directory" } }), (paths) => f(first(paths)))

/**
 * Shows a message box and reports the button clicked, by its label, or
 * `Option.none()` when it closed without one.
 *
 * **Details**
 *
 * The first button is the default. With two or more, the last is the one
 * Escape picks. The box opens over the window the user is in, and
 * interrupting the Command closes it.
 *
 * **Example** (Confirming a discard)
 *
 * ```ts
 * QtCommand.messageBox(
 *   { text: "Discard your changes?", icon: "question", buttons: ["Discard", "Cancel"] },
 *   (choice) => Msg.Answered({ discard: Option.contains(choice, "Discard") })
 * )
 * ```
 *
 * @stability experimental
 * @category commands
 * @since 0.1.0
 */
export const messageBox = <const Buttons extends ReadonlyArray<string>, Msg>(
  options: Omit<Qt.MessageBoxOptions, "buttons"> & { readonly buttons: Buttons },
  f: (choice: Option.Option<Buttons[number]>) => Msg
): Command.Mapped<Command.Issued<Option.Option<number>, never, Option.Option<number>, "Effect">, Msg> =>
  Command.map(
    MessageBox.make({ options }),
    (index) =>
      f(Option.flatMap(index, (i) => Option.fromUndefinedOr(options.buttons[i] as Buttons[number] | undefined)))
  )
