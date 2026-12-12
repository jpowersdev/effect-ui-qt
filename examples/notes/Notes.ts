// A small notes app: a menu bar with shortcuts, file dialogs, notes saved as
// JSON, a list with a context menu, drag-and-drop to open, a confirmation
// before losing work, an About window and a tray icon.
import { Command, Head, UiSchema } from "effect/ui"
import { Array as Arr, Effect, Option, Schema, String as Str } from "effect"
// oxlint-disable-next-line effecttsgo/node-builtin-import -- effect's FileSystem and Path need @effect/platform-node, which this package doesn't depend on
import { readFile, writeFile } from "node:fs/promises"
// oxlint-disable-next-line effecttsgo/node-builtin-import -- effect's FileSystem and Path need @effect/platform-node, which this package doesn't depend on
import { basename } from "node:path"
import { fileURLToPath } from "node:url"
import { Qt, QtCommand, QtSubscription } from "../../src/index.ts"

export const Note = Schema.Struct({ title: Schema.String, body: Schema.String })
export type Note = typeof Note.Type

export const NotesFile = Schema.Struct({ notes: Schema.Array(Note) })

const icon = fileURLToPath(new URL("../../assets/icon.svg", import.meta.url))

export const NotesModel = Schema.Struct({
  notes: Schema.Array(Note),
  selected: Schema.Finite,
  path: Schema.String,
  dirty: Schema.Boolean,
  about: Schema.Boolean,
  status: Schema.String,
  // What to do once the user has answered "save changes?".
  afterAnswer: Schema.Literals(["nothing", "new", "open", "quit"])
})
export type NotesModel = typeof NotesModel.Type

export const NotesMessage = UiSchema.TaggedEnum({
  PressedNew: {},
  PressedOpen: {},
  PressedSave: {},
  PressedSaveAs: {},
  PressedQuit: {},
  RequestedClose: {},
  AnsweredUnsaved: { choice: Schema.Literals(["Save", "Discard", "Cancel", "none"]) },
  ChoseOpenPath: { path: Schema.String },
  ChoseSavePath: { path: Schema.String },
  Cancelled: {},
  Loaded: { path: Schema.String, notes: Schema.Array(Note) },
  Saved: { path: Schema.String },
  Failed: { error: Schema.String },
  DroppedFiles: { paths: Schema.Array(Schema.String) },
  AddedNote: {},
  DeletedNote: {},
  DuplicatedNote: {},
  SelectedNote: { index: Schema.Finite },
  EditedTitle: { value: Schema.String },
  EditedBody: { value: Schema.String },
  OpenedAbout: {},
  ClosedAbout: {},
  ActivatedTray: {}
})
const M = NotesMessage

// -- file Commands: the body reports success or failure as a message --------

// The file system refused a read or a write; `message` says why.
class FileError
  extends Schema.TaggedError<FileError, { readonly brand: unique symbol }>()("FileError", { message: Schema.String })
{}

const fileError = (cause: unknown) => FileError.make({ message: String(cause) })

export const ReadNotes = Command.make(
  "Notes.read",
  { args: { path: Schema.String } },
  ({ path }) =>
    Effect.tryPromise({ try: () => readFile(path, "utf8"), catch: fileError }).pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(Schema.fromJsonString(NotesFile))),
      Effect.match({
        onSuccess: ({ notes }) => M.Loaded({ path, notes }),
        onFailure: (error) => M.Failed({ error: `Couldn't open ${basename(path)}: ${error.message}` })
      })
    )
)

export const WriteNotes = Command.make(
  "Notes.write",
  { args: { path: Schema.String, notes: Schema.Array(Note) } },
  ({ notes, path }) =>
    Schema.encodeEffect(Schema.fromJsonString(NotesFile, { space: 2 }))({ notes }).pipe(
      Effect.flatMap((file) => Effect.tryPromise({ try: () => writeFile(path, file + "\n"), catch: fileError })),
      Effect.match({
        onSuccess: () => M.Saved({ path }),
        onFailure: (error) => M.Failed({ error: `Couldn't save ${basename(path)}: ${error.message}` })
      })
    )
)

const filter = "Notes (*.json);;All files (*)"

const openDialog = QtCommand.openFile(
  Option.match({ onNone: () => M.Cancelled(), onSome: (path) => M.ChoseOpenPath({ path }) }),
  { title: "Open notes", filter }
)

const saveDialog = QtCommand.saveFile(
  Option.match({ onNone: () => M.Cancelled(), onSome: (path) => M.ChoseSavePath({ path }) }),
  { title: "Save notes", filter, defaultSuffix: "json" }
)

const askUnsaved = QtCommand.messageBox(
  {
    title: "Unsaved changes",
    text: "Save your changes first?",
    detail: "Your notes have changes that aren't saved.",
    icon: "question",
    buttons: ["Save", "Discard", "Cancel"]
  },
  (choice) => M.AnsweredUnsaved({ choice: Option.getOrElse(choice, () => "none" as const) })
)

const fresh: Pick<NotesModel, "notes" | "selected" | "path" | "dirty"> = {
  notes: [{ title: "Welcome", body: "Right-click a note for more, or drop a .json file on the list to open it." }],
  selected: 0,
  path: "",
  dirty: false
}

const edit = (model: NotesModel, f: (note: Note) => Note): Partial<NotesModel> => ({
  notes: Arr.map(model.notes, (note, i) => (i === model.selected ? f(note) : note)),
  dirty: true
})

// oxlint-disable-next-line effecttsgo/missing-pipeable-signature -- a component, whose call signature effect/ui's Component gives it
export const Notes = Qt.component({
  name: "Notes",
  model: NotesModel,
  message: NotesMessage
}).make({
  init: () => ({ ...fresh, about: false, status: "Ready", afterAnswer: "nothing" as const }),
  update: {
    PressedNew: ($) => $.model.dirty ? $.evolve({ afterAnswer: "new" }).run(askUnsaved) : $.evolve({ ...fresh, status: "New notes" }),
    PressedOpen: ($) => $.model.dirty ? $.evolve({ afterAnswer: "open" }).run(askUnsaved) : $.run(openDialog),
    PressedSave: ($) =>
      $.model.path === "" ? $.run(saveDialog) : $.run(WriteNotes.make({ path: $.model.path, notes: $.model.notes })),
    PressedSaveAs: ($) => $.run(saveDialog),
    PressedQuit: ($) => $.model.dirty ? $.evolve({ afterAnswer: "quit" }).run(askUnsaved) : $.run(QtCommand.quit()),
    RequestedClose: ($) => $.evolve({ afterAnswer: "quit" }).run(askUnsaved),
    AnsweredUnsaved: ($, { choice }) => {
      const afterAnswer = $.model.afterAnswer
      if (choice === "Cancel" || choice === "none") return $.evolve({ afterAnswer: "nothing" })
      if (choice === "Save") return $.run($.model.path === "" ? saveDialog : WriteNotes.make({ path: $.model.path, notes: $.model.notes }))
      // Discard
      const next = $.evolve({ dirty: false, afterAnswer: "nothing" })
      return afterAnswer === "quit"
        ? next.run(QtCommand.quit())
        : afterAnswer === "open"
        ? next.run(openDialog)
        : $.evolve({ ...fresh, status: "New notes", afterAnswer: "nothing" })
    },
    ChoseOpenPath: ($, { path }) => $.run(ReadNotes.make({ path })),
    ChoseSavePath: ($, { path }) => $.run(WriteNotes.make({ path, notes: $.model.notes })),
    Cancelled: ($) => $.evolve({ afterAnswer: "nothing" }),
    Loaded: ($, { notes, path }) =>
      $.evolve({ notes, path, selected: notes.length > 0 ? 0 : -1, dirty: false, status: `Opened ${basename(path)}` }),
    Saved: ($, { path }) => {
      const saved = $.evolve({ path, dirty: false, status: `Saved ${basename(path)}` })
      // A save the user asked for on the way to something else carries on.
      const afterAnswer = $.model.afterAnswer
      return afterAnswer === "quit"
        ? saved.run(QtCommand.quit())
        : afterAnswer === "open"
        ? saved.evolve({ afterAnswer: "nothing" }).run(openDialog)
        : afterAnswer === "new"
        ? $.evolve({ ...fresh, status: "New notes", afterAnswer: "nothing" })
        : saved
    },
    Failed: ($, { error }) => $.evolve({ status: error, afterAnswer: "nothing" }),
    DroppedFiles: ($, { paths }) =>
      Option.match(Arr.findFirst(paths, Str.endsWith(".json")), {
        onNone: () => $.evolve({ status: "Drop a .json notes file to open it" }),
        onSome: (path) => $.run(ReadNotes.make({ path }))
      }),
    AddedNote: ($) =>
      $.evolve({
        notes: (notes) => [...notes, { title: `Note ${notes.length + 1}`, body: "" }],
        selected: $.model.notes.length,
        dirty: true
      }),
    DeletedNote: ($) => {
      if ($.model.selected < 0) return $.model
      const notes = Arr.filter($.model.notes, (_, i) => i !== $.model.selected)
      return $.evolve({ notes, selected: Math.min($.model.selected, notes.length - 1), dirty: true })
    },
    DuplicatedNote: ($) => {
      const note = $.model.notes[$.model.selected]
      if (note === undefined) return $.model
      return $.evolve({
        notes: (notes) => [...notes, { ...note, title: `${note.title} (copy)` }],
        selected: $.model.notes.length,
        dirty: true
      })
    },
    SelectedNote: ($, { index }) => $.evolve({ selected: index }),
    EditedTitle: ($, { value }) => $.evolve(edit($.model, (note) => ({ ...note, title: value }))),
    EditedBody: ($, { value }) => $.evolve(edit($.model, (note) => ({ ...note, body: value }))),
    OpenedAbout: ($) => $.evolve({ about: true }),
    ClosedAbout: ($) => $.evolve({ about: false }),
    ActivatedTray: ($) => $.evolve({ status: "Hello from the tray" })
  },
  subscriptions: ({ model }) => [
    // Closing with unsaved notes asks first.
    QtSubscription.onCloseRequested(() => model.dirty ? M.RequestedClose() : undefined)
  ],
  head: ({ model }) => [
    Head.title(`${model.dirty ? "• " : ""}${model.path === "" ? "Untitled" : basename(model.path)} — Notes`)
  ],
  view: (h, model) => {
    const note = model.notes[model.selected]
    return h.view.style({ flexDirection: "column", flex: 1 }).children(
      h.menuBar.children(
        h.menu.title("&File").children(
          h.action.shortcut("Ctrl+N").on("triggered", M.PressedNew()).children("New"),
          h.action.shortcut("Ctrl+O").on("triggered", M.PressedOpen()).children("Open…"),
          h.action.shortcut("Ctrl+S").on("triggered", M.PressedSave()).children("Save"),
          h.action.shortcut("Ctrl+Shift+S").on("triggered", M.PressedSaveAs()).children("Save As…"),
          h.separator,
          h.action.shortcut("Ctrl+Q").on("triggered", M.PressedQuit()).children("Quit")
        ),
        h.menu.title("&Note").children(
          h.action.shortcut("Ctrl+Shift+N").on("triggered", M.AddedNote()).children("Add Note"),
          h.action.enabled(note !== undefined).on("triggered", M.DuplicatedNote()).children("Duplicate"),
          h.action.enabled(note !== undefined).on("triggered", M.DeletedNote()).children("Delete")
        ),
        h.menu.title("&Help").children(
          h.action.on("triggered", M.OpenedAbout()).children("About Notes")
        )
      ),
      h.view.style({ flexDirection: "row", flex: 1, padding: 10 }).children(
        h.list.attr("id", "notes").style({ width: 200, marginRight: 10 })
          .items(Arr.map(model.notes, (n) => n.title || "Untitled"))
          .selectedIndex(model.selected)
          .on("change", ({ index }) => M.SelectedNote({ index }))
          .on("drop", ({ paths }) => M.DroppedFiles({ paths }))
          .children(
            h.contextMenu.children(
              h.action.on("triggered", M.AddedNote()).children("Add Note"),
              h.action.enabled(note !== undefined).on("triggered", M.DuplicatedNote()).children("Duplicate"),
              h.separator,
              h.action.enabled(note !== undefined).on("triggered", M.DeletedNote()).children("Delete")
            )
          ),
        h.view.style({ flexDirection: "column", flex: 1 }).children(
          h.input.attr("id", "title").enabled(note !== undefined).placeholder("Title").value(note?.title ?? "")
            .on("input", ({ value }) => M.EditedTitle({ value })),
          h.textarea.attr("id", "body").style({ flex: 1, marginTop: 8 }).enabled(note !== undefined)
            .placeholder("Write something…").value(note?.body ?? "")
            .on("input", ({ value }) => M.EditedBody({ value }))
        )
      ),
      h.text.attr("id", "status").style({ paddingHorizontal: 10, paddingBottom: 6, color: Qt.palette("placeholder-text") })
        .children(`${model.notes.length} notes · ${model.status}`),
      h.trayIcon.icon(icon).tooltip("Notes").on("activated", M.ActivatedTray()).children(
        h.menu.children(h.action.on("triggered", M.PressedQuit()).children("Quit Notes"))
      ),
      model.about && h.window.title("About Notes").size(320, 150).modal(true).on("close", M.ClosedAbout()).children(
        h.view.style({ flexDirection: "column", padding: 16, flex: 1 }).children(
          h.text.style({ fontWeight: "bold", fontSize: 15 }).children("Notes"),
          h.text.style({ marginTop: 6, flex: 1 }).wordWrap(true).children("A small app on Effect UI and Qt."),
          h.button.attr("id", "about-ok").style({ alignSelf: "flex-end" }).on("clicked", M.ClosedAbout()).children("OK")
        )
      )
    )
  }
})
