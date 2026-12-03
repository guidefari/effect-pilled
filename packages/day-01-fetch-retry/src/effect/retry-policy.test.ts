import { expect, it } from "@effect/vitest"
import { Duration, Effect, Fiber, Random, Schedule } from "effect"
import { TestClock } from "effect/testing"

import { NetworkError, retryable } from "../shared/errors.ts"
import { retryPolicy } from "./retry-policy.ts"

const halfwayRandom: Random.Random = {
  nextIntUnsafe: () => 0,
  nextDoubleUnsafe: () => 0.5,
}

it.effect("uses half of each exponential delay when jitter draws 0.5", () =>
  Effect.gen(function* () {
    const step = yield* Schedule.toStep(retryPolicy)
    const delays: Array<number> = []

    for (let index = 0; index < 3; index++) {
      const [, duration] = yield* step(0, undefined)
      delays.push(Duration.toMillis(duration))
    }

    expect(delays).toEqual([125, 250, 500])
  }).pipe(Effect.provideService(Random.Random, halfwayRandom)),
)

it.effect("waits between three retries and then exposes the last failure", () =>
  Effect.gen(function* () {
    let attempts = 0
    const failure = new NetworkError("Offline")
    const fiber = yield* Effect.suspend(() => {
      attempts++

      return Effect.fail(failure)
    }).pipe(
      Effect.retry({ schedule: retryPolicy, while: retryable }),
      Effect.flip,
      Effect.forkChild,
    )

    yield* TestClock.adjust("124 millis")
    expect(attempts).toBe(1)
    yield* TestClock.adjust("1 millis")
    expect(attempts).toBe(2)
    yield* TestClock.adjust("250 millis")
    expect(attempts).toBe(3)
    yield* TestClock.adjust("500 millis")
    expect(attempts).toBe(4)
    expect(yield* Fiber.join(fiber)).toBe(failure)
  }).pipe(Effect.provideService(Random.Random, halfwayRandom)),
)
