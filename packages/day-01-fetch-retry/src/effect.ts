import { Duration, Effect, Random, Schedule } from "effect"

import { HttpError, NetworkError } from "./errors.ts"

export const retryPolicy = Schedule.exponential("250 millis").pipe(
  Schedule.modifyDelay(({ duration }) =>
    Effect.map(Random.next, (n) => Duration.times(duration, n)),
  ),
  Schedule.upTo({ times: 3 }),
)

export const get = Effect.fnUntraced(function* (url: string) {
  const response = yield* Effect.tryPromise({
    try: (signal) => fetch(url, { signal }),
    catch: (cause) => new NetworkError("Fetch failed", { cause }),
  })

  if (!response.ok) {
    return yield* Effect.fail(new HttpError(response.status))
  }

  return response
})
