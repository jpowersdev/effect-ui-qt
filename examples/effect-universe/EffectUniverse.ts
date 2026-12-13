// Effect Universe desktop browser: a 3-pane native Qt app for exploring active
// Effect v4 libraries and tooling on npm.
import { Array as Arr, Clock, Effect, Option, Order, Schema, String as Str } from "effect"
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http"
import { Command, Head, UiSchema } from "effect/ui"
// oxlint-disable-next-line effecttsgo/node-builtin-import -- effect's ChildProcess needs @effect/platform-node, which this package doesn't depend on
import { spawn } from "node:child_process"
// oxlint-disable-next-line effecttsgo/node-builtin-import -- effect's FileSystem needs @effect/platform-node, which this package doesn't depend on
import { readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
// oxlint-disable-next-line effecttsgo/node-builtin-import -- effect's Path needs @effect/platform-node, which this package doesn't depend on
import { Qt, QtCommand, QtSubscription } from "@jpowersdev/effect-ui-qt"
import { join } from "node:path"

const CATALOG_URL = "https://raw.githubusercontent.com/jpowersdev/effect-universe/main/data/catalog.json"

const CACHE_PATH = join(tmpdir(), "effect-universe-catalog.json")

const EFFECT_UNIVERSE_REPO_URL = "https://github.com/jpowersdev/effect-universe"

export const CatalogPackage = Schema.Struct({
  name: Schema.String,
  version: Schema.String,
  effectRange: Schema.NullOr(Schema.String),
  effectDepKind: Schema.NullOr(Schema.String),
  latestPublishedAt: Schema.String
})
export type CatalogPackage = typeof CatalogPackage.Type

export const CatalogRepo = Schema.Struct({
  repo: Schema.String,
  url: Schema.String,
  docsUrl: Schema.NullOr(Schema.String),
  topic: Schema.String,
  topicLabel: Schema.String,
  summary: Schema.String,
  details: Schema.String,
  packages: Schema.Array(CatalogPackage)
})
export type CatalogRepo = typeof CatalogRepo.Type

export const Catalog = Schema.Struct({
  generatedAt: Schema.String,
  effectLatestV4: Schema.String,
  repositoryCount: Schema.Finite,
  repositories: Schema.Array(CatalogRepo)
})
export type Catalog = typeof Catalog.Type

const CatalogFromJson = Schema.fromJsonString(Catalog)
const decodeCatalogEffect = Schema.decodeUnknownEffect(CatalogFromJson)
const decodeCatalogOption = Schema.decodeUnknownOption(CatalogFromJson)

const emptyCatalog: Catalog = {
  generatedAt: "",
  effectLatestV4: "4.x",
  repositoryCount: 0,
  repositories: []
}

const readCachedCatalog = (): Catalog | undefined => {
  try {
    const raw = readFileSync(CACHE_PATH, "utf8")
    const decoded = decodeCatalogOption(raw)
    return decoded._tag === "Some" ? decoded.value : undefined
  } catch {
    return undefined
  }
}

export const UniverseProps = Schema.Struct({
  initialCatalog: Schema.optional(Catalog)
})

const SORT_OPTIONS = [
  "Sort: Recently Updated",
  "Sort: Name (A-Z)",
  "Sort: Most Packages"
] as const

const searchRef = Qt.ref("search", "input")
const reposScrollRef = Qt.ref("repos", "scrollView")
const inspectorScrollRef = Qt.ref("inspector", "scrollView")

export const UniverseModel = Schema.Struct({
  catalog: Catalog,
  query: Schema.String,
  topic: Schema.String,
  sortIndex: Schema.Finite,
  selectedRepo: Schema.String,
  selectedPackageIndex: Schema.Finite,
  hoveredPackageIndex: Schema.Finite,
  lastEscapeAt: Schema.Finite,
  refreshing: Schema.Boolean,
  status: Schema.String
})
export type UniverseModel = typeof UniverseModel.Type

export const UniverseMessage = UiSchema.TaggedEnum({
  EditedQuery: { value: Schema.String },
  SelectedTopic: { topic: Schema.String },
  SelectedSort: { index: Schema.Finite },
  SelectedRepo: { repo: Schema.String },
  SelectedPackage: { index: Schema.Finite },
  HoveredPackage: { index: Schema.Finite },
  ActivatedPackage: { index: Schema.Finite },
  CopyInstall: {},
  OpenUrl: { url: Schema.String },
  PressedRefresh: {},
  Refreshed: { catalog: Catalog },
  RefreshFailed: { error: Schema.String },
  FocusSearch: {},
  PressedEscape: {},
  HandledEscape: { now: Schema.Finite },
  ResetFilters: {},
  PressedQuit: {},
  Noop: {}
})
const M = UniverseMessage

// -- Commands ---------------------------------------------------------------

export const FetchCatalog = Command.make(
  "EffectUniverse.fetchCatalog",
  {},
  () =>
    Effect.gen(function*() {
      const client = yield* HttpClient.HttpClient
      const response = yield* client.execute(
        HttpClientRequest.get(CATALOG_URL).pipe(
          HttpClientRequest.setHeader("user-agent", "effect-ui-qt-example")
        )
      )
      const raw = yield* response.text
      const catalog = yield* decodeCatalogEffect(raw)
      yield* Effect.sync(() => {
        try {
          writeFileSync(CACHE_PATH, raw, "utf8")
        } catch {
          // Ignore cache write failures on read-only filesystems
        }
      })
      return catalog
    }).pipe(
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- Command.make only provides framework services
      Effect.provide(FetchHttpClient.layer),
      Effect.match({
        onSuccess: (catalog) => M.Refreshed({ catalog }),
        onFailure: (error) => M.RefreshFailed({ error: String(error) })
      })
    )
)

export const ReadEscapeTime = Command.make(
  "EffectUniverse.readEscapeTime",
  {},
  () => Clock.currentTimeMillis.pipe(Effect.map((now) => M.HandledEscape({ now })))
)

const openExternalUrl = (url: string): void => {
  const [cmd, args]: [string, ReadonlyArray<string>] = process.platform === "darwin"
    ? ["open", [url]]
    : process.platform === "win32"
    ? ["cmd", ["/c", "start", "", url]]
    : ["xdg-open", [url]]
  const child = spawn(cmd, args, { detached: true, stdio: "ignore" })
  child.unref()
}

export const OpenExternal = Command.make(
  "EffectUniverse.openExternal",
  { args: { url: Schema.String } },
  ({ url }) =>
    Effect.sync(() => {
      openExternalUrl(url)
      return M.Noop()
    })
)

// -- Pure helpers -----------------------------------------------------------

interface TopicEntry {
  readonly topic: string
  readonly label: string
  readonly count: number
}

const latestPublished = (repo: CatalogRepo): string => {
  let latest = ""
  for (const pkg of repo.packages) {
    if (pkg.latestPublishedAt > latest) latest = pkg.latestPublishedAt
  }
  return latest
}

const matchesQuery = (repo: CatalogRepo, rawQuery: string): boolean => {
  const q = Str.toLowerCase(Str.trim(rawQuery))
  if (q === "") return true
  if (Str.includes(q)(Str.toLowerCase(repo.repo))) return true
  if (Str.includes(q)(Str.toLowerCase(repo.topicLabel))) return true
  if (Str.includes(q)(Str.toLowerCase(repo.summary))) return true
  if (Str.includes(q)(Str.toLowerCase(repo.details))) return true
  return Arr.some(repo.packages, (pkg) => Str.includes(q)(Str.toLowerCase(pkg.name)))
}

const topicOrder: Order.Order<TopicEntry> = Order.combine(
  Order.mapInput(Order.flip(Order.Number), (entry: TopicEntry) => entry.count),
  Order.mapInput(Order.String, (entry: TopicEntry) => entry.label)
)

const repoByNameOrder: Order.Order<CatalogRepo> = Order.mapInput(Order.String, (repo: CatalogRepo) => repo.repo)

const repoByRecentOrder: Order.Order<CatalogRepo> = Order.combine(
  Order.mapInput(Order.flip(Order.String), latestPublished),
  repoByNameOrder
)

const repoByPackageCountOrder: Order.Order<CatalogRepo> = Order.combine(
  Order.mapInput(Order.flip(Order.Number), (repo: CatalogRepo) => repo.packages.length),
  repoByNameOrder
)

const computeTopics = (repos: ReadonlyArray<CatalogRepo>, query: string): ReadonlyArray<TopicEntry> => {
  const counts = new Map<string, { label: string; count: number }>()
  let total = 0
  for (const repo of repos) {
    if (!matchesQuery(repo, query)) continue
    total += 1
    const existing = counts.get(repo.topic)
    if (existing === undefined) {
      counts.set(repo.topic, { label: repo.topicLabel, count: 1 })
    } else {
      existing.count += 1
    }
  }
  const entries = Arr.map([...counts.entries()], ([topic, { label, count }]) => ({ topic, label, count }))
  const sorted = Arr.sort(entries, topicOrder)
  return [{ topic: "", label: "All Repositories", count: total }, ...sorted]
}

const computeFilteredRepos = (
  repos: ReadonlyArray<CatalogRepo>,
  topic: string,
  query: string,
  sortIndex: number
): ReadonlyArray<CatalogRepo> => {
  const filtered = Arr.filter(repos, (repo) => (topic === "" || repo.topic === topic) && matchesQuery(repo, query))
  const order = sortIndex === 1
    ? repoByNameOrder
    : sortIndex === 2
    ? repoByPackageCountOrder
    : repoByRecentOrder
  return Arr.sort(filtered, order)
}

const resolveActiveRepo = (
  filtered: ReadonlyArray<CatalogRepo>,
  selectedRepo: string
): CatalogRepo | undefined =>
  Option.getOrElse(
    Arr.findFirst(filtered, (r) => r.repo === selectedRepo),
    () => filtered[0]
  )

const formatDate = (iso: string): string => Str.slice(0, 10)(iso)

const formatDetails = (details: string): string => {
  const sentences = Arr.filter(Str.split(/(?<=\.)\s+/)(details), (s) => s.length > 0)
  if (sentences.length <= 2) return details
  const paragraphs: Array<string> = []
  for (let i = 0; i < sentences.length; i += 2) {
    paragraphs.push(Arr.join(sentences.slice(i, i + 2), " "))
  }
  return Arr.join(paragraphs, "\n\n")
}

const shortKind = (kind: string | null): string =>
  kind === "dependency" ? "dep" : kind === "devDependency" ? "dev" : (kind ?? "—")

const truncate = (value: string, max: number): string => value.length > max ? `${Str.slice(0, max - 1)(value)}…` : value

const repoSubline = (repo: CatalogRepo): string => {
  const first = repo.packages[0]
  if (first === undefined) return repo.topicLabel
  const extra = repo.packages.length > 1 ? ` +${repo.packages.length - 1}` : ""
  const range = first.effectRange !== null ? ` · ${first.effectRange}` : ""
  return truncate(`${first.name}${extra}${range}`, 30)
}

// -- Component --------------------------------------------------------------

export const EffectUniverse = Qt.component({
  name: "EffectUniverse",
  props: UniverseProps,
  model: UniverseModel,
  message: UniverseMessage
}).make({
  init: ($) => {
    if ($.props.initialCatalog !== undefined) {
      const initial = computeFilteredRepos($.props.initialCatalog.repositories, "", "", 0)
      return {
        catalog: $.props.initialCatalog,
        query: "",
        topic: "",
        sortIndex: 0,
        selectedRepo: initial[0]?.repo ?? "",
        selectedPackageIndex: 0,
        hoveredPackageIndex: -1,
        lastEscapeAt: 0,
        refreshing: false,
        status: "Ready · Ctrl+R to refresh"
      }
    }
    const cached = readCachedCatalog()
    const catalog = cached ?? emptyCatalog
    const initial = computeFilteredRepos(catalog.repositories, "", "", 0)
    return $.set({
      catalog,
      query: "",
      topic: "",
      sortIndex: 0,
      selectedRepo: initial[0]?.repo ?? "",
      selectedPackageIndex: 0,
      hoveredPackageIndex: -1,
      lastEscapeAt: 0,
      refreshing: true,
      status: cached !== undefined ? "Refreshing live catalog…" : "Loading catalog from GitHub…"
    }).run(FetchCatalog.make({}))
  },
  update: {
    EditedQuery: ($, { value }) => {
      const nextRepos = computeFilteredRepos($.model.catalog.repositories, $.model.topic, value, $.model.sortIndex)
      const active = resolveActiveRepo(nextRepos, $.model.selectedRepo)
      return $.evolve({
        query: value,
        selectedRepo: active?.repo ?? "",
        selectedPackageIndex: 0
      })
    },
    SelectedTopic: ($, { topic }) => {
      if (topic === $.model.topic) return $.model
      const nextRepos = computeFilteredRepos($.model.catalog.repositories, topic, $.model.query, $.model.sortIndex)
      return $.evolve({
        topic,
        selectedRepo: nextRepos[0]?.repo ?? "",
        selectedPackageIndex: 0,
        hoveredPackageIndex: -1
      }).run(
        QtCommand.scrollTo(reposScrollRef, 0, () => M.Noop()),
        QtCommand.scrollTo(inspectorScrollRef, 0, () => M.Noop())
      )
    },
    SelectedSort: ($, { index }) => {
      if (index === $.model.sortIndex) return $.model
      const nextRepos = computeFilteredRepos($.model.catalog.repositories, $.model.topic, $.model.query, index)
      return $.evolve({
        sortIndex: index,
        selectedRepo: nextRepos[0]?.repo ?? "",
        selectedPackageIndex: 0,
        hoveredPackageIndex: -1
      }).run(
        QtCommand.scrollTo(reposScrollRef, 0, () => M.Noop()),
        QtCommand.scrollTo(inspectorScrollRef, 0, () => M.Noop())
      )
    },
    SelectedRepo: ($, { repo }) => {
      if (repo === $.model.selectedRepo) return $.model
      return $.evolve({
        selectedRepo: repo,
        selectedPackageIndex: 0,
        hoveredPackageIndex: -1
      }).run(QtCommand.scrollTo(inspectorScrollRef, 0, () => M.Noop()))
    },
    SelectedPackage: ($, { index }) => $.evolve({ selectedPackageIndex: index }),
    HoveredPackage: ($, { index }) => $.evolve({ hoveredPackageIndex: index }),
    ActivatedPackage: ($, { index }) => {
      const filtered = computeFilteredRepos(
        $.model.catalog.repositories,
        $.model.topic,
        $.model.query,
        $.model.sortIndex
      )
      const repo = resolveActiveRepo(filtered, $.model.selectedRepo)
      const pkg = repo?.packages[index] ?? repo?.packages[0]
      if (pkg === undefined) return $.model
      const cmd = `pnpm add ${pkg.name}`
      return $.evolve({ selectedPackageIndex: index, status: `Copied: ${cmd}` }).run(
        QtCommand.writeClipboardText(cmd)
      )
    },
    CopyInstall: ($) => {
      const filtered = computeFilteredRepos(
        $.model.catalog.repositories,
        $.model.topic,
        $.model.query,
        $.model.sortIndex
      )
      const repo = resolveActiveRepo(filtered, $.model.selectedRepo)
      const pkg = repo?.packages[$.model.selectedPackageIndex] ?? repo?.packages[0]
      if (pkg === undefined) return $.model
      const cmd = `pnpm add ${pkg.name}`
      return $.evolve({ status: `Copied: ${cmd}` }).run(
        QtCommand.writeClipboardText(cmd)
      )
    },
    OpenUrl: ($, { url }) =>
      $.evolve({ status: `Opened ${url}` }).run(
        OpenExternal.make({ url })
      ),
    PressedRefresh: ($) =>
      $.model.refreshing
        ? $.model
        : $.evolve({ refreshing: true, status: "Fetching live catalog.json from GitHub…" }).run(
          FetchCatalog.make({})
        ),
    Refreshed: ($, { catalog }) => {
      const nextRepos = computeFilteredRepos(catalog.repositories, $.model.topic, $.model.query, $.model.sortIndex)
      const active = resolveActiveRepo(nextRepos, $.model.selectedRepo)
      return $.evolve({
        catalog,
        refreshing: false,
        selectedRepo: active?.repo ?? "",
        selectedPackageIndex: 0,
        status: `Refreshed live (${catalog.repositoryCount} repos · effect@${catalog.effectLatestV4})`
      })
    },
    RefreshFailed: ($, { error }) =>
      $.evolve({
        refreshing: false,
        status: `Refresh failed: ${error}`
      }),
    FocusSearch: ($) => $.run(QtCommand.focus(searchRef, () => M.Noop())),
    PressedEscape: ($) => $.model.query === "" ? $.model : $.run(ReadEscapeTime.make({})),
    HandledEscape: ($, { now }) => {
      if ($.model.query === "") return $.evolve({ lastEscapeAt: 0 })
      if ($.model.lastEscapeAt > 0 && now - $.model.lastEscapeAt <= 450) {
        const nextRepos = computeFilteredRepos($.model.catalog.repositories, $.model.topic, "", $.model.sortIndex)
        return $.evolve({
          query: "",
          selectedRepo: nextRepos[0]?.repo ?? "",
          selectedPackageIndex: 0,
          hoveredPackageIndex: -1,
          lastEscapeAt: 0,
          status: "Search cleared"
        }).run(
          QtCommand.scrollTo(reposScrollRef, 0, () => M.Noop()),
          QtCommand.scrollTo(inspectorScrollRef, 0, () => M.Noop())
        )
      }
      return $.evolve({
        lastEscapeAt: now,
        status: "Press Esc again to clear search"
      })
    },
    ResetFilters: ($) => {
      const nextRepos = computeFilteredRepos($.model.catalog.repositories, "", "", 0)
      return $.evolve({
        query: "",
        topic: "",
        sortIndex: 0,
        selectedRepo: nextRepos[0]?.repo ?? "",
        selectedPackageIndex: 0,
        status: "Filters reset"
      })
    },
    PressedQuit: ($) => $.run(QtCommand.quit()),
    Noop: ($) => $.model
  },
  subscriptions: () => [
    QtSubscription.shortcuts([
      { keys: "Ctrl+K", message: M.FocusSearch() },
      { keys: "Escape", message: M.PressedEscape() },
      { keys: "Ctrl+R", message: M.PressedRefresh() },
      { keys: "Ctrl+Q", message: M.PressedQuit() }
    ])
  ],
  head: ({ model }) => [
    Head.title(`Effect Universe · ${model.catalog.repositoryCount} repos · effect@${model.catalog.effectLatestV4}`)
  ],
  view: (h, model) => {
    const topics = computeTopics(model.catalog.repositories, model.query)
    const filteredRepos = computeFilteredRepos(
      model.catalog.repositories,
      model.topic,
      model.query,
      model.sortIndex
    )
    const activeRepo = resolveActiveRepo(filteredRepos, model.selectedRepo)
    const activePkg = activeRepo?.packages[model.selectedPackageIndex] ?? activeRepo?.packages[0]

    return h.view.style({ flexDirection: "column", flex: 1 }).children(
      // Native Menu Bar
      h.menuBar.children(
        h.menu.title("&File").children(
          h.action.shortcut("Ctrl+R").enabled(!model.refreshing).on("triggered", M.PressedRefresh())
            .children("Refresh Catalog"),
          h.separator,
          h.action.shortcut("Ctrl+Q").on("triggered", M.PressedQuit()).children("Quit")
        ),
        h.menu.title("&Edit").children(
          h.action.shortcut("Ctrl+K").on("triggered", M.FocusSearch()).children("Focus Search"),
          h.action.shortcut("Ctrl+Shift+C").enabled(activePkg !== undefined).on("triggered", M.CopyInstall())
            .children("Copy Install Command"),
          h.separator,
          h.action.on("triggered", M.ResetFilters()).children("Reset Filters")
        ),
        h.menu.title("&Help").children(
          h.action.on("triggered", M.OpenUrl({ url: EFFECT_UNIVERSE_REPO_URL }))
            .children("Effect Universe on GitHub")
        )
      ),
      // Top Toolbar
      h.view.style({
        flexDirection: "row",
        alignItems: "center",
        padding: 10
      }).children(
        h.view.attr("id", "search-box").style({
          flexDirection: "row",
          alignItems: "center",
          flex: 1,
          marginRight: 8,
          backgroundColor: "#111114",
          borderWidth: 1,
          borderColor: "#2e2e36",
          borderRadius: 5,
          paddingRight: 6
        }).children(
          h.input.ref(searchRef).attr("id", "search").style({ flex: 1 })
            .placeholder(`Search ${model.catalog.repositoryCount} repos & packages…`)
            .value(model.query)
            .on("input", ({ value }) => M.EditedQuery({ value })),
          h.text.attr("id", "kbd-badge").children("Ctrl+K")
        ),
        h.select.attr("id", "sort").style({ width: 200, marginRight: 8 })
          .options([...SORT_OPTIONS])
          .selectedIndex(model.sortIndex)
          .on("change", ({ index }) => M.SelectedSort({ index })),
        h.button.attr("id", "refresh").enabled(!model.refreshing)
          .on("clicked", M.PressedRefresh())
          .children(model.refreshing ? "Refreshing…" : "Refresh")
      ),
      // 3-Pane Split Body
      h.view.style({ flexDirection: "row", flex: 1, paddingHorizontal: 10, paddingBottom: 8 }).children(
        // Pane 1: Topics
        h.view.style({ flexDirection: "column", width: 192, marginRight: 10 }).children(
          h.text.attr("id", "topics-label").style({
            fontSize: 10,
            color: "#71717a",
            marginBottom: 6
          }).children("TOPICS"),
          h.scrollView.attr("id", "topics").style({ flex: 1 }).children(
            h.view.style({ flexDirection: "column", padding: 5, width: 178 }).children(
              ...Arr.map(topics, (t) => {
                const active = t.topic === model.topic
                return h.view.key(t.topic || "__all__")
                  .style({
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingHorizontal: 8,
                    paddingVertical: 7,
                    borderRadius: 5,
                    backgroundColor: active ? "#25252d" : "#16161a"
                  })
                  .on("click", M.SelectedTopic({ topic: t.topic }))
                  .children(
                    h.text.style({
                      fontSize: 11.5,
                      fontWeight: active ? "bold" : "normal",
                      color: active ? "#f4f4f5" : "#a1a1aa"
                    }).children(truncate(t.label, 19)),
                    h.text.attr("id", "topic-count").style({
                      fontSize: 10.5,
                      color: active ? "#d4d4d8" : "#71717a"
                    }).children(String(t.count))
                  )
              })
            )
          )
        ),
        // Pane 2: Repositories
        h.view.style({ flexDirection: "column", width: 242, marginRight: 10 }).children(
          h.text.attr("id", "repos-label").style({
            fontSize: 10,
            color: "#71717a",
            marginBottom: 6
          }).children(`REPOSITORIES (${filteredRepos.length})`),
          h.scrollView.ref(reposScrollRef).attr("id", "repos").style({ flex: 1 }).children(
            h.view.style({ flexDirection: "column", padding: 5, width: 226 }).children(
              ...Arr.map(filteredRepos, (r) => {
                const active = activeRepo?.repo === r.repo
                return h.view.key(r.repo)
                  .style({
                    flexDirection: "column",
                    paddingHorizontal: 8,
                    paddingVertical: 8,
                    borderRadius: 5,
                    borderWidth: 1,
                    borderColor: active ? "#383844" : "#16161a",
                    backgroundColor: active ? "#222229" : "#16161a"
                  })
                  .on("click", M.SelectedRepo({ repo: r.repo }))
                  .children(
                    h.text.attr("id", "repo-item-name").style({
                      fontSize: 11,
                      fontWeight: active ? "bold" : "normal",
                      color: active ? "#ffffff" : "#c4c4cc"
                    }).children(truncate(r.repo, 26)),
                    h.text.style({
                      fontSize: 10.5,
                      color: "#71717a",
                      marginTop: 2
                    }).children(repoSubline(r))
                  )
              })
            )
          )
        ),
        // Pane 3: Inspector
        h.scrollView.ref(inspectorScrollRef).attr("id", "inspector").style({ flex: 1 }).children(
          activeRepo === undefined
            ? h.view.style({ padding: 20 }).children(
              h.text.style({ color: "#71717a", fontSize: 13 })
                .children("No repositories match your current filter.")
            )
            : h.view.style({ flexDirection: "column", padding: 14, width: 432 }).children(
              h.view.style({
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between"
              }).children(
                h.text.attr("id", "repo-title").style({ fontSize: 15, fontWeight: "bold", color: "#f4f4f5" })
                  .children(truncate(activeRepo.repo, 28)),
                h.view.style({
                  backgroundColor: "#1d1d24",
                  borderWidth: 1,
                  borderColor: "#2c2c36",
                  borderRadius: 3,
                  paddingHorizontal: 6,
                  paddingVertical: 2
                }).children(
                  h.text.attr("id", "topic-pill").children(activeRepo.topicLabel)
                )
              ),
              h.text.style({ fontSize: 12.5, color: "#e4e4e7", marginTop: 8, maxWidth: 404 }).wordWrap(true)
                .children(activeRepo.summary),
              // Action Row
              h.view.style({ flexDirection: "row", marginTop: 10 }).children(
                h.button.attr("id", "open-github").style({ marginRight: 6 })
                  .on("clicked", M.OpenUrl({ url: activeRepo.url }))
                  .children("Open GitHub ↗"),
                activeRepo.docsUrl !== null &&
                  h.button.attr("id", "open-docs")
                    .on("clicked", M.OpenUrl({ url: activeRepo.docsUrl }))
                    .children("Open Docs ↗")
              ),
              // Details
              h.text.style({
                fontSize: 12,
                color: "#a1a1aa",
                marginTop: 12,
                maxWidth: 404
              }).wordWrap(true).children(formatDetails(activeRepo.details)),
              // Packages Table
              h.text.attr("id", "packages-label").style({
                fontSize: 10,
                color: "#71717a",
                marginTop: 14,
                marginBottom: 6
              }).children(`PACKAGES (${activeRepo.packages.length}) · CLICK ROW TO COPY`),
              h.view.attr("id", "packages").style({
                flexDirection: "column",
                backgroundColor: "#16161a",
                borderWidth: 1,
                borderColor: "#282830",
                borderRadius: 6,
                padding: 1
              }).children(
                h.view.style({
                  flexDirection: "row",
                  backgroundColor: "#1d1d22",
                  paddingHorizontal: 10,
                  paddingVertical: 6
                }).children(
                  h.text.style({ flex: 1, fontSize: 10, color: "#8b8b96" }).children("PACKAGE"),
                  h.text.style({ width: 62, fontSize: 10, color: "#8b8b96" }).children("VER"),
                  h.text.style({ width: 64, fontSize: 10, color: "#8b8b96" }).children("EFFECT"),
                  h.text.style({ width: 46, fontSize: 10, color: "#8b8b96" }).children("KIND")
                ),
                h.view.style({ height: 1, backgroundColor: "#282830" }),
                ...Arr.map(activeRepo.packages, (pkg, idx) => {
                  const hovered = idx === model.hoveredPackageIndex
                  return h.view.key(pkg.name)
                    .attr("id", `pkg-row-${idx}`)
                    .style({
                      flexDirection: "row",
                      alignItems: "center",
                      paddingHorizontal: 10,
                      paddingVertical: 7,
                      backgroundColor: hovered ? "#22222a" : idx % 2 === 1 ? "#19191f" : "#16161a"
                    })
                    .on("mouseenter", M.HoveredPackage({ index: idx }))
                    .on("mouseleave", M.HoveredPackage({ index: -1 }))
                    .on("click", M.ActivatedPackage({ index: idx }))
                    .children(
                      h.text.style({
                        flex: 1,
                        fontSize: 11.5,
                        color: hovered ? "#ffffff" : "#f4f4f5"
                      }).children(pkg.name),
                      h.text.style({ width: 62, fontSize: 11.5, color: "#d4d4d8" }).children(pkg.version),
                      h.text.style({ width: 64, fontSize: 11.5, color: "#8b8b96" }).children(pkg.effectRange ?? "—"),
                      h.text.style({ width: 46, fontSize: 11.5, color: "#8b8b96" }).children(
                        shortKind(pkg.effectDepKind)
                      )
                    )
                })
              )
            )
        )
      ),
      // Bottom Status Bar
      h.view.style({
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: 12,
        paddingVertical: 7,
        backgroundColor: "#18181c"
      }).children(
        h.text.attr("id", "catalog-meta").style({ fontSize: 11, color: "#71717a" })
          .children(
            model.catalog.generatedAt === ""
              ? "Loading catalog…"
              : `${model.catalog.repositoryCount} repositories · effect@${model.catalog.effectLatestV4} · Updated ${
                formatDate(model.catalog.generatedAt)
              }`
          ),
        h.text.attr("id", "status").style({ fontSize: 11, color: "#a1a1aa" })
          .children(model.status)
      )
    )
  }
})
