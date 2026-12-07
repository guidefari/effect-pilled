import { importProducts as typescript } from "../src/plain/import-products"
import { runImportProducts as effect } from "../src/effect/run"
import { httpImportOne as plainHttpImportOne } from "../src/plain/http-product"
import { httpImportOne as effectHttpImportOne } from "../src/effect/http-product"
import type { ImportOptions } from "../src/shared/contracts"

const ids = [1, 2, 3, 4, 5, 6, 7, 8]
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(request) {
    const path = new URL(request.url).pathname
    const saving = path.startsWith("/catalogue/")
    console.log(`${saving ? "save " : "fetch"} ${path.split("/").at(-1)}`)
    await Bun.sleep(saving ? 100 : 200)
    return new Response("ok")
  },
})
try {
  const implementations = {
    typescript: (options: ImportOptions) =>
      typescript(ids, plainHttpImportOne(server.url.origin), options),
    effect: (options: ImportOptions) =>
      effect(ids, effectHttpImportOne(server.url.origin), options),
  }
  for (const [name, run] of Object.entries(implementations)) {
    console.log(`\n${name}: 8 products, 3 slots, fetch then save`)
    await run({
      concurrency: 3,
      signal: new AbortController().signal,
    })
    console.log("All 8 saved.")
  }
} finally {
  await server.stop(true)
}
