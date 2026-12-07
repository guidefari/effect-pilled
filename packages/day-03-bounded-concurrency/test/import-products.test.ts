import { expect, it } from "vitest"
import { importProducts as typescript } from "../src/plain/import-products"
import { runImportProducts as effect } from "../src/effect/run"
import { httpImportOne as plainHttpImportOne } from "../src/plain/http-product"
import { httpImportOne as effectHttpImportOne } from "../src/effect/http-product"
import type { ImportOptions } from "../src/shared/contracts"
import { startServer } from "./support/http-server"

const ids = [1, 2, 3, 4, 5, 6, 7, 8]

const implementations = {
  typescript: (ids: ReadonlyArray<number>, origin: string, options: ImportOptions) =>
    typescript(ids, plainHttpImportOne(origin), options),
  effect: (ids: ReadonlyArray<number>, origin: string, options: ImportOptions) =>
    effect(ids, effectHttpImportOne(origin), options),
}

for (const [name, run] of Object.entries(implementations)) {
  it(`${name}: holds the slot until the real save request finishes`, async () => {
    const server = startServer()
    const caller = new AbortController()
    const result = run(ids, server.origin, {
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
    const result = run(ids, server.origin, {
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
      await Promise.all([1, 2, 3].map((id) => server.waitForAbort(`/products/${id}`)))
      expect(server.aborted.toSorted()).toEqual(["/products/1", "/products/2", "/products/3"])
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
    const result = run(ids, server.origin, {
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
      await Promise.all([1, 3].map((id) => server.waitForAbort(`/products/${id}`)))
      expect(server.aborted.toSorted()).toEqual(["/products/1", "/products/3"])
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
      await run(ids, server.origin, {
        signal: new AbortController().signal,
        concurrency: 3,
      })
      const saves = server.received.filter((path) => path.startsWith("/catalogue/"))
      expect(saves.toSorted()).toEqual(ids.map((id) => `/catalogue/${id}`))
    } finally {
      await server.close()
    }
  })

  it(`${name}: cancellation aborts a save request already in progress`, async () => {
    const server = startServer()
    const caller = new AbortController()
    const result = run(ids, server.origin, {
      signal: caller.signal,
      concurrency: 3,
    }).then(
      () => "completed",
      () => "cancelled",
    )
    try {
      await server.waitFor("/products/3")
      server.release("/products/1")
      await server.waitFor("/catalogue/1")
      caller.abort()
      expect(await result).toBe("cancelled")
      await Promise.all([
        server.waitForAbort("/catalogue/1"),
        server.waitForAbort("/products/2"),
        server.waitForAbort("/products/3"),
      ])
      expect(server.received).not.toContain("/products/4")
      expect(server.aborted.toSorted()).toEqual(["/catalogue/1", "/products/2", "/products/3"])
    } finally {
      caller.abort()
      server.releaseAll()
      await result
      await server.close()
    }
  })
}
