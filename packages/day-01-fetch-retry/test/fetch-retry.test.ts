import { describe, expect, it } from "@effect/vitest"
import { Effect } from "effect"

import { get } from "../src/effect/fetch.ts"
import { retryPolicy } from "../src/effect/retry-policy.ts"
import { getWithRetry } from "../src/plain/fetch-with-retry.ts"
import { HttpError, NetworkError, retryable } from "../src/shared/errors.ts"
import { startServer } from "./support/http-server.ts"

const transient = [502, 503, 504]
const permanent = [400, 401, 404, 429, 500]

const fixture = (statuses: ReadonlyArray<number>, body?: string) =>
  Effect.acquireRelease(
    Effect.sync(() => startServer(statuses, body)),
    (server) => Effect.promise(() => server.close()),
  )

const request = (url: string) =>
  get(url).pipe(Effect.retry({ schedule: retryPolicy, while: retryable }))

describe("plain TypeScript", () => {
  it.each(transient)("recovers after HTTP %s", async (status) => {
    const server = startServer([status, 200])

    try {
      const response = await getWithRetry(server.url)
      expect(response.status).toBe(200)
      expect(server.requests()).toBe(2)
      await response.text()
    } finally {
      await server.close()
    }
  })

  it("stops after four attempts", async () => {
    const server = startServer([503])

    try {
      await expect(getWithRetry(server.url)).rejects.toMatchObject({ status: 503 })
      expect(server.requests()).toBe(4)
    } finally {
      await server.close()
    }
  })

  it.each(permanent)("does not retry HTTP %s", async (status) => {
    const server = startServer([status])

    try {
      await expect(getWithRetry(server.url)).rejects.toMatchObject({ status })
      expect(server.requests()).toBe(1)
    } finally {
      await server.close()
    }
  })

  it("does not retry invalid JSON", async () => {
    const server = startServer([200], "not json")

    try {
      const response = await getWithRetry(server.url)
      await expect(response.json()).rejects.toBeInstanceOf(SyntaxError)
      expect(server.requests()).toBe(1)
    } finally {
      await server.close()
    }
  })

  it("exposes rejected fetches as network errors", async () => {
    await expect(getWithRetry("http://127.0.0.1:1")).rejects.toBeInstanceOf(NetworkError)
  })
})

describe("Effect", () => {
  for (const status of transient) {
    it.live(`recovers after HTTP ${status}`, () =>
      Effect.gen(function* () {
        const server = yield* fixture([status, 200])
        const response = yield* request(server.url)
        expect(response.status).toBe(200)
        expect(server.requests()).toBe(2)
        yield* Effect.promise(() => response.text())
      }),
    )
  }

  it.live("stops after four attempts", () =>
    Effect.gen(function* () {
      const server = yield* fixture([503])
      const failure = yield* Effect.flip(request(server.url))
      expect(failure).toBeInstanceOf(HttpError)
      expect(server.requests()).toBe(4)
    }),
  )

  for (const status of permanent) {
    it.live(`does not retry HTTP ${status}`, () =>
      Effect.gen(function* () {
        const server = yield* fixture([status])
        const failure = yield* Effect.flip(request(server.url))
        expect(failure).toMatchObject({ status })
        expect(server.requests()).toBe(1)
      }),
    )
  }

  it.live("does not retry invalid JSON", () =>
    Effect.gen(function* () {
      const server = yield* fixture([200], "not json")
      const response = yield* request(server.url)
      yield* Effect.promise(async () => {
        await expect(response.json()).rejects.toBeInstanceOf(SyntaxError)
      })
      expect(server.requests()).toBe(1)
    }),
  )

  it.live("allows one caller to choose no retries", () =>
    Effect.gen(function* () {
      const server = yield* fixture([503])
      const failure = yield* Effect.flip(
        get(server.url).pipe(Effect.retry({ times: 0, while: retryable })),
      )
      expect(failure).toBeInstanceOf(HttpError)
      expect(server.requests()).toBe(1)
    }),
  )

  it.live("exposes rejected fetches as network errors", () =>
    Effect.gen(function* () {
      const failure = yield* Effect.flip(request("http://127.0.0.1:1"))
      expect(failure).toBeInstanceOf(NetworkError)
    }),
  )
})
