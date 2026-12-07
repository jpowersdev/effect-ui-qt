---
title: "Query and RouterStack"
description: "Effect UI's Query and RouterStack work on this host as they do on others."
sidebar:
  order: 9
---

Effect UI's Query and RouterStack don't depend on the host, so they work here unchanged.

## Query

```ts
class GetGreeting extends Query.Service<GetGreeting>()("app/GetGreeting", {
  args: { name: Schema.String },
  success: Schema.String,
  staleTime: "1 minute"
}) {}

const Greeter = Qt.component({
  name: "Greeter",
  model: Schema.Null,
  message: Schema.Never,
  queries: { greeting: { query: GetGreeting, args: () => ({ name: "Qt" }) } }
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    AsyncResult.match(h.queries.greeting, {
      onInitial: () => h.text.children("Loading…"),
      onFailure: () => h.text.children("Failed"),
      onSuccess: ({ value }) => h.text.children(value)
    })
})

QtHost.run(Greeter, {}).pipe(
  Effect.provide(GetGreeting.toLayer(({ name }) => Effect.succeed(`Hello, ${name}`))),
  Effect.runFork
)
```

## RouterStack

```ts
RouterStack.Screens(h, {
  entries: stack,
  screen: (s, { route }, covered) =>
    s.el("view").prop("visible", !covered).children(
      IssueRoute.match(route, {
        Issues: () => IssueList(s, { key: "issues" }),
        Issue: ({ params }) => IssuePage(s, { key: "issue", props: params })
      })
    )
})
```

RouterStack keeps covered screens mounted, so going back keeps their widgets and state. Hiding them is up to the
app: draw each screen in a `view` with `visible` set to `!covered`.

[`test/effect-ui.test.ts`](https://github.com/jpowersdev/effect-ui-qt/blob/main/test/effect-ui.test.ts) has both, complete.
