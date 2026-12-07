import type { ImportProduct } from "../shared/contracts"

export const makeImportOne =
  (fetchProduct: ImportProduct, saveProduct: ImportProduct): ImportProduct =>
  async (id, options) => {
    await fetchProduct(id, options)
    await saveProduct(id, options)
  }
