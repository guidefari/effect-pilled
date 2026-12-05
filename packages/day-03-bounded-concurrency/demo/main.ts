import { importProducts as typescript } from "../src/plain/import-products"
import { runImportProducts as effect } from "../src/effect/run"
import { httpImportOne } from "../src/shared/http-product"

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
  for (const [name, run] of Object.entries({ typescript, effect })) {
    console.log(`\n${name}: 8 products, 3 slots, fetch then save`)
    await run(ids, httpImportOne(server.url.origin), {
      concurrency: 3,
      signal: new AbortController().signal,
    })
    console.log("All 8 saved.")
  }
} finally {
  await server.stop(true)
}
