import { Effect } from "effect"

import { get, retryPolicy } from "./effect.ts"
import { retryable } from "./errors.ts"
import { getWithRetry } from "./plain.ts"

const attempts = new Map<string, number>()
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request) {
    const path = new URL(request.url).pathname
    const attempt = (attempts.get(path) ?? 0) + 1
    attempts.set(path, attempt)

    if (attempt < 3) {
      return new Response(null, { status: 503 })
    }

    return Response.json({ path, attempt, message: "Recovered" })
  },
})

try {
  const plain = await getWithRetry(new URL("/plain", server.url).href)
  console.log("TypeScript:", await plain.text())

  const effect = await Effect.runPromise(
    get(new URL("/effect", server.url).href).pipe(
      Effect.retry({ schedule: retryPolicy, while: retryable }),
    ),
  )
  console.log("Effect:", await effect.text())
} finally {
  await server.stop(true)
}
