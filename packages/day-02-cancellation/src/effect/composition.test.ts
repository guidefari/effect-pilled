import { expect, it } from "@effect/vitest"
import { Effect, Fiber } from "effect"
import { TestClock } from "effect/testing"
import { importTracks, loadProducts, refreshProducts } from "./composition"

it.effect("interrupts an import before saving", () =>
  Effect.gen(function* () {
    let saves = 0
    const program = importTracks({
      readExport: Effect.succeed([{ id: "1" }]),
      validateTracks: (tracks) => Effect.as(Effect.sleep("1 second"), tracks),
      saveTracks: () =>
        Effect.sync(() => {
          saves += 1
        }),
    })
    const fiber = yield* Effect.forkChild(program)
    yield* TestClock.adjust("100 millis")
    yield* Fiber.interrupt(fiber)
    yield* TestClock.adjust("2 seconds")
    expect(saves).toBe(0)
  }),
)

it.effect("interrupts active children and never starts queued work", () =>
  Effect.gen(function* () {
    const started: Array<string> = []
    const cleaned: Array<string> = []
    const fiber = yield* loadProducts(["1", "2", "3"], (id) =>
      Effect.gen(function* () {
        started.push(id)
        yield* Effect.sleep("1 second")
      }).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            cleaned.push(id)
          }),
        ),
      ),
    ).pipe(Effect.forkChild)
    yield* TestClock.adjust("100 millis")
    expect(started).toEqual(["1", "2"])
    yield* Fiber.interrupt(fiber)
    yield* TestClock.adjust("2 seconds")
    expect(started).toEqual(["1", "2"])
    expect(cleaned.toSorted()).toEqual(["1", "2"])
  }),
)

it.effect("interrupts the wait before the next refresh", () =>
  Effect.gen(function* () {
    let refreshes = 0
    const fiber = yield* refreshProducts(
      Effect.sync(() => {
        refreshes += 1
      }),
    ).pipe(Effect.forkChild)
    yield* TestClock.adjust("1 second")
    expect(refreshes).toBe(1)
    yield* Fiber.interrupt(fiber)
    yield* TestClock.adjust("1 minute")
    expect(refreshes).toBe(1)
  }),
)
