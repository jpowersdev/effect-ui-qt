// Runs vitest under qode, whose process never exits on its own (it runs Qt's
// event loop): exit once the run is over. Workers inherit qode as execPath.
import { startVitest } from "vitest/node"

const ctx = await startVitest("test", process.argv.slice(2), { run: true, watch: false })
const failed = ctx === undefined || ctx.state.getCountOfFailedTests() > 0 || ctx.state.getUnhandledErrors().length > 0
await ctx?.close()
process.exit(failed ? 1 : 0)
