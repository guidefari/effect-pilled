import { Effect } from "effect"
import { FetchHttpClient, HttpClient, HttpClientResponse } from "effect/http"
import { makeImportOne } from "./product"
import type { ImportProduct } from "./product"

export function httpImportOne(origin: string): ImportProduct {
  const request =
    (method: "GET" | "POST", path: string): ImportProduct =>
    (id) =>
      Effect.gen(function* () {
        const response = yield* method === "GET"
          ? HttpClient.get(`${origin}${path}/${id}`)
          : HttpClient.post(`${origin}${path}/${id}`)
        yield* response.text
        yield* HttpClientResponse.filterStatusOk(response)
      }).pipe(Effect.provide(FetchHttpClient.layer))
  return makeImportOne(request("GET", "/products"), request("POST", "/catalogue"))
}
