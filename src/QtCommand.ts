/**
 * Commands that act on Qt widgets through refs, on the clipboard and on the
 * window. Each resolves on the host, so a component's `update` stays pure.
 *
 * @stability experimental
 * @since 0.0.0
 */
import * as Command from "@effect/ui/Command"
import * as Component from "@effect/ui/Component"
import * as Renderer from "@effect/ui/Renderer"
import type * as NG from "@nodegui/nodegui"
import type * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import * as Qt from "./Qt.ts"

/** Whether the ref pointed at a mounted widget. */
export interface Found {
  readonly found: boolean
}

const ScrollPositionSchema = Schema.Union([Schema.Number, Schema.Struct({ x: Schema.Number, y: Schema.Number })])

const ClipboardModeSchema = Schema.Literals(["clipboard", "selection"])

const withNode = <N, A>(
  ref: Renderer.Ref<N>,
  f: (host: Context.Service.Shape<typeof Qt.Host>, node: N) => A
): Effect.Effect<Option.Option<A>, never, Renderer.Refs | Qt.Host> =>
  Renderer.Refs.use((refs) =>
    Effect.flatMap(refs.lookup(ref), (node) =>
      Option.isNone(node)
        ? Effect.succeed(Option.none())
        : Qt.Host.useSync((host) => Option.some(f(host, node.value))))
  )

const found = <N>(
  ref: Renderer.Ref<N>,
  f: (host: Context.Service.Shape<typeof Qt.Host>, node: N) => void
): Effect.Effect<Found, never, Renderer.Refs | Qt.Host> =>
  Effect.map(withNode(ref, f), (done): Found => ({ found: Option.isSome(done) }))

/** The Command definition behind {@link focus}. */
export const Focus: Command.Factory<{ readonly ref: Renderer.Ref<any> }, Found> = Command.make(
  "QtCommand.focus",
  { args: { ref: Renderer.Ref } },
  ({ ref }) => found(ref, (host, node) => host.focus(node as NG.QWidget))
)

/** The Command definition behind {@link blur}. */
export const Blur: Command.Factory<{ readonly ref: Renderer.Ref<any> }, Found> = Command.make(
  "QtCommand.blur",
  { args: { ref: Renderer.Ref } },
  ({ ref }) => found(ref, (host, node) => host.blur(node as NG.QWidget))
)

/** The Command definition behind {@link scrollTo}. */
export const ScrollTo: Command.Factory<
  { readonly ref: Renderer.Ref<any>; readonly position: Qt.ScrollPosition },
  Found
> = Command.make(
  "QtCommand.scrollTo",
  { args: { ref: Renderer.Ref, position: ScrollPositionSchema } },
  ({ position, ref }) => found(ref, (host, node) => host.scrollTo(node as NG.QScrollArea, position))
)

/** The Command definition behind {@link scrollBy}. */
export const ScrollBy: Command.Factory<
  { readonly ref: Renderer.Ref<any>; readonly delta: Qt.ScrollPosition },
  Found
> = Command.make(
  "QtCommand.scrollBy",
  { args: { ref: Renderer.Ref, delta: ScrollPositionSchema } },
  ({ delta, ref }) => found(ref, (host, node) => host.scrollBy(node as NG.QScrollArea, delta))
)

/** The Command definition behind {@link measure}. */
export const Measure: Command.Factory<{ readonly ref: Renderer.Ref<any> }, Option.Option<Qt.Rect>> = Command.make(
  "QtCommand.measure",
  { args: { ref: Renderer.Ref } },
  ({ ref }) => withNode(ref, (host, node) => host.measure(node as NG.QWidget))
)

/** The Command definition behind {@link quit}. */
export const Quit: Command.Factory<{}, Component.Noop> = Command.make(
  "QtCommand.quit",
  { args: {} },
  () =>
    Qt.Host.useSync((host) => {
      host.quit()
      return Component.noop
    })
)

/** The Command definition behind {@link writeClipboardText}. */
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

/** The Command definition behind {@link readClipboardText}. */
export const ReadClipboardText: Command.Factory<{ readonly mode: Qt.ClipboardMode }, string> = Command.make(
  "QtCommand.readClipboardText",
  { args: { mode: ClipboardModeSchema } },
  ({ mode }) => Qt.Host.useSync((host) => host.readClipboard(mode))
)

/** Gives the ref's widget keyboard focus. */
export const focus = <N extends NG.QWidget, Msg>(
  ref: Renderer.Ref<N>,
  f: (result: Found) => Msg
): Command.Mapped<Command.Issued<Found, never, Found, "Effect">, Msg> => Command.map(Focus.make({ ref }), f)

/** Takes keyboard focus from the ref's widget. */
export const blur = <N extends NG.QWidget, Msg>(
  ref: Renderer.Ref<N>,
  f: (result: Found) => Msg
): Command.Mapped<Command.Issued<Found, never, Found, "Effect">, Msg> => Command.map(Blur.make({ ref }), f)

/** Scrolls a `scrollView` to `position` (a number is vertical). */
export const scrollTo = <N extends NG.QScrollArea, Msg>(
  ref: Renderer.Ref<N>,
  position: Qt.ScrollPosition,
  f: (result: Found) => Msg
): Command.Mapped<Command.Issued<Found, never, Found, "Effect">, Msg> =>
  Command.map(ScrollTo.make({ ref, position }), f)

/** Scrolls a `scrollView` by `delta` (a number is vertical). */
export const scrollBy = <N extends NG.QScrollArea, Msg>(
  ref: Renderer.Ref<N>,
  delta: Qt.ScrollPosition,
  f: (result: Found) => Msg
): Command.Mapped<Command.Issued<Found, never, Found, "Effect">, Msg> =>
  Command.map(ScrollBy.make({ ref, delta }), f)

/** The ref's widget's bounds relative to the window content, if mounted. */
export const measure = <N extends NG.QWidget, Msg>(
  ref: Renderer.Ref<N>,
  f: (rect: Option.Option<Qt.Rect>) => Msg
): Command.Mapped<
  Command.Issued<Option.Option<Qt.Rect>, never, Option.Option<Qt.Rect>, "Effect">,
  Msg
> => Command.map(Measure.make({ ref }), f)

/** Closes the window without asking `onCloseRequested`, ending `QtHost.run`. */
export const quit = (): Command.Issued<Component.Noop, never, Component.Noop, "Effect"> => Quit.make({})

/** Puts `text` on the clipboard (or the primary selection). */
export const writeClipboardText = (
  text: string,
  mode: Qt.ClipboardMode = "clipboard"
): Command.Issued<Component.Noop, never, Component.Noop, "Effect"> => WriteClipboardText.make({ text, mode })

/** Reads the clipboard's text (or the primary selection's). Empty when it holds none. */
export const readClipboardText = <Msg>(
  f: (text: string) => Msg,
  mode: Qt.ClipboardMode = "clipboard"
): Command.Mapped<Command.Issued<string, never, string, "Effect">, Msg> =>
  Command.map(ReadClipboardText.make({ mode }), f)

// ---------------------------------------------------------------------------
// Dialogs
// ---------------------------------------------------------------------------

/** Options for the file dialog Commands. */
export interface FileDialogOptions {
  readonly title?: string | undefined
  /** The directory, or file, it starts at. */
  readonly directory?: string | undefined
  /** Qt name filters, such as `"Images (*.png *.jpg);;All files (*)"`. */
  readonly filter?: string | undefined
}

const FileDialogSchema = Schema.Struct({
  mode: Schema.Literals(["open", "openMany", "save", "directory"]),
  title: Schema.optional(Schema.String),
  directory: Schema.optional(Schema.String),
  filter: Schema.optional(Schema.String),
  defaultSuffix: Schema.optional(Schema.String)
})

/** The Command definition behind the file dialogs. Resolves with the chosen paths. */
export const FileDialog: Command.Factory<{ readonly options: Qt.FileDialogOptions }, ReadonlyArray<string>> = Command
  .make(
    "QtCommand.fileDialog",
    { args: { options: FileDialogSchema } },
    ({ options }) => Qt.Host.use((host) => Effect.promise((signal) => host.fileDialog(options, signal)))
  )

const MessageBoxSchema = Schema.Struct({
  text: Schema.String,
  title: Schema.optional(Schema.String),
  detail: Schema.optional(Schema.String),
  icon: Schema.optional(Schema.Literals(["none", "information", "warning", "critical", "question"])),
  buttons: Schema.Array(Schema.String)
})

/** The Command definition behind {@link messageBox}. Resolves with the clicked button's index. */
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
 * Asks for a file to open. `Option.none()` when the user cancels. Interrupting
 * the Command closes the dialog.
 */
export const openFile = <Msg>(
  f: (path: Option.Option<string>) => Msg,
  options?: FileDialogOptions | undefined
): Command.Mapped<Command.Issued<ReadonlyArray<string>, never, ReadonlyArray<string>, "Effect">, Msg> =>
  Command.map(FileDialog.make({ options: { ...options, mode: "open" } }), (paths) => f(first(paths)))

/** Asks for files to open. Empty when the user cancels. */
export const openFiles = <Msg>(
  f: (paths: ReadonlyArray<string>) => Msg,
  options?: FileDialogOptions | undefined
): Command.Mapped<Command.Issued<ReadonlyArray<string>, never, ReadonlyArray<string>, "Effect">, Msg> =>
  Command.map(FileDialog.make({ options: { ...options, mode: "openMany" } }), f)

/**
 * Asks where to save a file; the desktop asks before replacing one.
 * `defaultSuffix` is added when the user types a name without one.
 */
export const saveFile = <Msg>(
  f: (path: Option.Option<string>) => Msg,
  options?: FileDialogOptions & { readonly defaultSuffix?: string | undefined } | undefined
): Command.Mapped<Command.Issued<ReadonlyArray<string>, never, ReadonlyArray<string>, "Effect">, Msg> =>
  Command.map(FileDialog.make({ options: { ...options, mode: "save" } }), (paths) => f(first(paths)))

/** Asks for a directory. */
export const chooseDirectory = <Msg>(
  f: (path: Option.Option<string>) => Msg,
  options?: FileDialogOptions | undefined
): Command.Mapped<Command.Issued<ReadonlyArray<string>, never, ReadonlyArray<string>, "Effect">, Msg> =>
  Command.map(FileDialog.make({ options: { ...options, mode: "directory" } }), (paths) => f(first(paths)))

/**
 * Shows a message box and reports the button clicked, by its label.
 * `Option.none()` when it was closed without one. The first button is the
 * default; with two or more, the last is Escape's.
 *
 * **Example** (Confirming a discard)
 *
 * ```ts
 * QtCommand.messageBox(
 *   { text: "Discard your changes?", icon: "question", buttons: ["Discard", "Cancel"] },
 *   (choice) => Msg.Answered({ discard: Option.contains(choice, "Discard") })
 * )
 * ```
 */
export const messageBox = <const Buttons extends ReadonlyArray<string>, Msg>(
  options: Omit<Qt.MessageBoxOptions, "buttons"> & { readonly buttons: Buttons },
  f: (choice: Option.Option<Buttons[number]>) => Msg
): Command.Mapped<Command.Issued<Option.Option<number>, never, Option.Option<number>, "Effect">, Msg> =>
  Command.map(
    MessageBox.make({ options }),
    (index) => f(Option.flatMap(index, (i) => Option.fromUndefinedOr(options.buttons[i] as Buttons[number] | undefined)))
  )
