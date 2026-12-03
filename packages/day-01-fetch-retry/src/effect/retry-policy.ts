import { Duration, Effect, Random, Schedule } from "effect"

export const retryPolicy = Schedule.exponential("250 millis").pipe(
  Schedule.modifyDelay(({ duration }) =>
    Effect.map(Random.next, (n) => Duration.times(duration, n)),
  ),
  Schedule.upTo({ times: 3 }),
)
