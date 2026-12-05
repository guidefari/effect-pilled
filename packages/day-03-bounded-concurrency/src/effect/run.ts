import { Effect } from "effect"
import type { ImportOptions, ImportProduct } from "../shared/contracts"
import { importProducts } from "./import-products"

export async function runImportProducts(
  ids: ReadonlyArray<number>,
  importOne: ImportProduct,
  options: ImportOptions,
): Promise<void> {
  options.signal.throwIfAborted()
  return Effect.runPromise(importProducts(ids, importOne, options), { signal: options.signal })
}
