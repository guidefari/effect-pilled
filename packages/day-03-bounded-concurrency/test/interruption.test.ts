import { expect, it } from "vitest"
import { Effect } from "effect"
import { importProducts as typescript } from "../src/plain/import-products"
import { runImportProducts as effect } from "../src/effect/run"
import type { ImportProduct } from "../src/shared/contracts"

for (const name of ["typescript", "effect"]) {
  it.each(["cancellation", "failure"])(
    `${name}: %s waits for active imports to stop`,
    async (scenario) => {
      const started = Promise.withResolvers<void>()
      const aborted = Promise.withResolvers<void>()
      const releaseCleanup = Promise.withResolvers<void>()
      const stopped = Promise.withResolvers<void>()
      const fail = Promise.withResolvers<void>()
      const siblingStarted = Promise.withResolvers<void>()
      const products: Array<number> = []
      const caller = new AbortController()
      let returned = false
      const onAbort = () => aborted.resolve()
      const importOne: ImportProduct = async (id, { signal }) => {
        products.push(id)
        if (id === 2) {
          siblingStarted.resolve()
          await fail.promise
          if (scenario === "failure") {
            throw new Error("Supplier unavailable")
          }
          return
        }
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
      const effectImportOne = (id: number) =>
        Effect.gen(function* () {
          products.push(id)
          if (id === 2) {
            siblingStarted.resolve()
            yield* Effect.promise(() => fail.promise)
            if (scenario === "failure") {
              return yield* Effect.fail(new Error("Supplier unavailable"))
            }
            return
          }
          started.resolve()
          yield* Effect.never.pipe(
            Effect.onInterrupt(() =>
              Effect.gen(function* () {
                aborted.resolve()
                yield* Effect.promise(() => releaseCleanup.promise)
                stopped.resolve()
              }),
            ),
          )
        })
      const options = { concurrency: 2, signal: caller.signal }
      const operation =
        name === "typescript"
          ? typescript([1, 2, 3], importOne, options)
          : effect([1, 2, 3], effectImportOne, options)
      const result = operation.then(
        () => {
          returned = true
          return "completed"
        },
        () => {
          returned = true
          return "stopped"
        },
      )
      try {
        await started.promise
        await siblingStarted.promise
        if (scenario === "cancellation") {
          caller.abort()
        }
        fail.resolve()
        await aborted.promise
        await new Promise<void>((resolve) => {
          setImmediate(resolve)
        })
        expect(returned).toBe(false)
        expect(products).toEqual([1, 2])
      } finally {
        caller.abort()
        fail.resolve()
        releaseCleanup.resolve()
        await stopped.promise
        expect(await result).toBe("stopped")
      }
      expect(returned).toBe(true)
    },
  )
}
