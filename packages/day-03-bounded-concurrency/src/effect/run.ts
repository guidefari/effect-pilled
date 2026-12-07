import { Effect } from "effect"
import type { ImportOptions } from "../shared/contracts"
import type { ImportProduct } from "./product"
import { importProducts } from "./import-products"

export async function runImportProducts(
  ids: ReadonlyArray<number>,
  importOne: ImportProduct,
  options: ImportOptions,
): Promise<void> {
  options.signal.throwIfAborted()
  return Effect.runPromise(importProducts(ids, importOne, options), { signal: options.signal })
}
