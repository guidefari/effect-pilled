import { expect, it } from "vitest"
import { importProducts as typescript } from "../src/plain/import-products"
import { runImportProducts as effect } from "../src/effect/run"
import type { ImportProduct } from "../src/shared/contracts"

for (const [name, run] of Object.entries({ typescript, effect })) {
  it(`${name}: exposes whether cancellation awaits wrapped promise cleanup`, async () => {
    const started = Promise.withResolvers<void>()
    const aborted = Promise.withResolvers<void>()
    const releaseCleanup = Promise.withResolvers<void>()
    const stopped = Promise.withResolvers<void>()
    const caller = new AbortController()
    let returned = false
    const onAbort = () => aborted.resolve()
    const importOne: ImportProduct = async (_id, { signal }) => {
      signal.addEventListener("abort", onAbort, { once: true })
      started.resolve()
      try {
        await aborted.promise
        await releaseCleanup.promise
      } finally {
        signal.removeEventListener("abort", onAbort)
        stopped.resolve()
      }
    }
    const result = run([1], importOne, { concurrency: 1, signal: caller.signal }).then(
      () => {
        returned = true
      },
      () => {
        returned = true
      },
    )
    try {
      await started.promise
      caller.abort()
      await aborted.promise
      if (name === "effect") {
        await result
        expect(returned).toBe(true)
      } else {
        await new Promise<void>((resolve) => {
          setImmediate(resolve)
        })
        expect(returned).toBe(false)
      }
    } finally {
      caller.abort()
      releaseCleanup.resolve()
      await stopped.promise
      await result
    }
  })
}
