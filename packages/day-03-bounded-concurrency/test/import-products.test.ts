import { expect, it } from "vitest"
import { importProducts as typescript } from "../src/plain/import-products"
import { runImportProducts as effect } from "../src/effect/run"
import { httpImportOne } from "../src/shared/http-product"
import { startServer } from "./support/http-server"

const ids = [1, 2, 3, 4, 5, 6, 7, 8]

for (const [name, run] of Object.entries({ typescript, effect })) {
  it(`${name}: holds the slot until the real save request finishes`, async () => {
    const server = startServer()
    const caller = new AbortController()
    const result = run(ids, httpImportOne(server.origin), {
      signal: caller.signal,
      concurrency: 3,
    }).then(
      () => "completed",
      () => "stopped",
    )
    try {
      await server.waitFor("/products/3")
      expect(server.received.toSorted()).toEqual(["/products/1", "/products/2", "/products/3"])
      server.release("/products/1")
      await server.waitFor("/catalogue/1")
      expect(server.received).not.toContain("/products/4")
      server.release("/catalogue/1")
      await server.waitFor("/products/4")
      expect(server.received).toContain("/products/4")
    } finally {
      caller.abort()
      server.releaseAll()
      await result
      await server.close()
    }
  })

  it(`${name}: cancellation prevents waiting products from being requested`, async () => {
    const server = startServer()
    const caller = new AbortController()
    const result = run(ids, httpImportOne(server.origin), {
      signal: caller.signal,
      concurrency: 3,
    }).then(
      () => "completed",
      () => "cancelled",
    )
    try {
      await server.waitFor("/products/3")
      caller.abort()
      expect(await result).toBe("cancelled")
      expect(server.received.toSorted()).toEqual(["/products/1", "/products/2", "/products/3"])
    } finally {
      caller.abort()
      server.releaseAll()
      await result
      await server.close()
    }
  })

  it(`${name}: a permanent HTTP failure stops the batch without starting later products`, async () => {
    const server = startServer()
    const caller = new AbortController()
    const result = run(ids, httpImportOne(server.origin), {
      signal: caller.signal,
      concurrency: 3,
    }).then(
      () => "completed",
      () => "failed",
    )
    try {
      await server.waitFor("/products/3")
      server.fail("/products/2")
      server.release("/products/2")
      expect(await result).toBe("failed")
      expect(server.received).not.toContain("/products/4")
      expect(server.received).not.toContain("/catalogue/2")
    } finally {
      caller.abort()
      server.releaseAll()
      await result
      await server.close()
    }
  })

  it(`${name}: saves every product once on a successful run`, async () => {
    const server = startServer()
    try {
      server.releaseAll()
      await run(ids, httpImportOne(server.origin), {
        signal: new AbortController().signal,
        concurrency: 3,
      })
      const saves = server.received.filter((path) => path.startsWith("/catalogue/"))
      expect(saves.toSorted()).toEqual(ids.map((id) => `/catalogue/${id}`))
    } finally {
      await server.close()
    }
  })
}
