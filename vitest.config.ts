import { defineConfig } from "vitest/config"

// Tests run under qode (`pnpm test` runs vitest with it, and forks inherit
// it), one fork at a time: Qt allows one QApplication per process.
// QT_QPA_PLATFORM=offscreen keeps windows off the desktop.
//
// NodeGui must load before Node enters its event loop: loading it hands qode
// Qt's run loop, and a later import (as a test file's is) leaves Qt's events
// unprocessed, so layout, focus and timers never happen. Preload it.
export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    pool: "forks",
    execArgv: ["--require", "@nodegui/nodegui"],
    maxWorkers: 1,
    isolate: false,
    setupFiles: ["test/setup.ts"],
    teardownTimeout: 2000,
    env: { QT_QPA_PLATFORM: "offscreen" }
  }
})
