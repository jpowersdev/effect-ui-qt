import * as Doctest from "@effect/doctest/Plugin"
import { defineConfig } from "vitest/config"

// Tests run under qode (`pnpm test` runs vitest with it, and forks inherit
// it), one fork at a time: Qt allows one QApplication per process.
// QT_QPA_PLATFORM=offscreen keeps windows off the desktop.
//
// NodeGui must load before Node enters its event loop: loading it hands qode
// Qt's run loop, and a later import (as a test file's is) leaves Qt's events
// unprocessed, so layout, focus and timers never happen. Preload it.
//
// The doctest plugin also runs the examples marked `ts import.meta.vitest` in
// src/'s JSDoc, as Effect does, under the same qode and offscreen Qt.
export default defineConfig({
  plugins: [Doctest.plugin()],
  // Examples import the package by name, as an app does; serve it from src/.
  resolve: {
    alias: [
      {
        find: /^@jpowersdev\/effect-ui-qt\/testing$/,
        replacement: new URL("src/testing/index.ts", import.meta.url).pathname
      },
      { find: /^@jpowersdev\/effect-ui-qt$/, replacement: new URL("src/index.ts", import.meta.url).pathname }
    ]
  },
  test: {
    include: ["test/**/*.test.ts"],
    includeSource: ["src/**/*.ts"],
    pool: "forks",
    execArgv: ["--require", "@nodegui/nodegui"],
    maxWorkers: 1,
    isolate: false,
    setupFiles: ["test/setup.ts"],
    teardownTimeout: 2000,
    env: { QT_QPA_PLATFORM: "offscreen" }
  }
})
