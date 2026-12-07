import { makeImportOne } from "./product"
import type { ImportProduct } from "../shared/contracts"

export function httpImportOne(origin: string): ImportProduct {
  const request =
    (method: string, path: string): ImportProduct =>
    async (id, { signal }) => {
      const response = await fetch(`${origin}${path}/${id}`, { method, signal })
      await response.text()
      if (!response.ok) {
        throw new Error(`Product ${id}: HTTP ${response.status}`)
      }
    }
  return makeImportOne(request("GET", "/products"), request("POST", "/catalogue"))
}
