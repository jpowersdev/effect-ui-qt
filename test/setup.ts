// qode runs Qt's event loop, so its process never exits on its own: leave
// when vitest closes the worker's channel.
process.once("disconnect", () => process.exit(0))
