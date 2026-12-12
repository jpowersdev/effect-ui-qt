// The task list's logic, shared by the Qt and Expo apps. It imports no host:
// each app finishes it with a view (and, if it likes, messages of its own).
import { Component, Head, UiSchema } from "effect/ui"
import { Array as Arr, Schema, String as Str } from "effect"

export const Filter = Schema.Literals(["all", "active", "done"])
export type Filter = typeof Filter.Type

export const FILTERS: ReadonlyArray<Filter> = ["all", "active", "done"]

export const Task = Schema.Struct({ id: Schema.Finite, title: Schema.String, done: Schema.Boolean })
export type Task = typeof Task.Type

export const TasksModel = Schema.Struct({
  tasks: Schema.Array(Task),
  draft: Schema.String,
  filter: Filter,
  nextId: Schema.Finite
})
export type TasksModel = typeof TasksModel.Type

// Messages name what the user asked for, not the gesture: a click in Qt,
// a tap on Android.
export const TasksMessage = UiSchema.TaggedEnum({
  ChangedDraft: { value: Schema.String },
  AddedTask: {},
  ToggledTask: { id: Schema.Finite },
  RemovedTask: { id: Schema.Finite },
  ChoseFilter: { filter: Filter },
  ClearedDone: {}
})

const TasksDef = Component.define({
  name: "Tasks",
  model: TasksModel,
  message: TasksMessage
})

// oxlint-disable-next-line effecttsgo/missing-pipeable-signature -- a component, whose call signature effect/ui's Component gives it
export const TasksLogic = TasksDef.logic({
  init: () => ({
    tasks: [
      { id: 1, title: "Try the Qt host", done: true },
      { id: 2, title: "Try the Expo host", done: false }
    ],
    draft: "",
    filter: "all" as const,
    nextId: 3
  }),
  update: {
    ChangedDraft: ($, { value }) => $.evolve({ draft: value }),
    AddedTask: ($) => {
      const title = Str.trim($.model.draft)
      if (title === "") return $.model
      return $.evolve({
        tasks: (tasks) => [...tasks, { id: $.model.nextId, title, done: false }],
        draft: "",
        nextId: (id) => id + 1
      })
    },
    ToggledTask: ($, { id }) =>
      $.evolve({ tasks: (tasks) => Arr.map(tasks, (t) => (t.id === id ? { ...t, done: !t.done } : t)) }),
    RemovedTask: ($, { id }) => $.evolve({ tasks: (tasks) => Arr.filter(tasks, (t) => t.id !== id) }),
    ChoseFilter: ($, { filter }) => $.evolve({ filter }),
    ClearedDone: ($) => $.evolve({ tasks: (tasks) => Arr.filter(tasks, (t) => !t.done) })
  },
  head: ({ model }) => [Head.title(`Tasks (${remaining(model)} left)`)]
})

// Plain functions of the Model, for every view to share.

export const visible = (model: TasksModel): ReadonlyArray<Task> =>
  Arr.filter(model.tasks, (t) => model.filter === "all" || (model.filter === "done") === t.done)

export const remaining = (model: TasksModel): number => Arr.filter(model.tasks, (t) => !t.done).length

export const summary = (model: TasksModel): string => {
  const left = remaining(model)
  return `${left} ${left === 1 ? "task" : "tasks"} left`
}

export const filterLabel: Readonly<Record<Filter, string>> = { all: "All", active: "Active", done: "Done" }
