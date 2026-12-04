import { describe, expect, test } from "vitest"
import { make as effect } from "../src/effect/get-with-retry"
import { make as fetchOnly } from "../src/plain/fetch-only"
import { make as plain } from "../src/plain/get-with-retry"
import { make as original } from "../src/plain/original"
import { liveNetwork, sleep } from "../src/shared/network"
import { startServer } from "./support/http-server"

const implementations = [
  ["original", original],
  ["fetch-only", fetchOnly],
  ["typescript", plain],
  ["effect", effect],
] satisfies ReadonlyArray<readonly [string, typeof plain]>

describe.each(implementations)("%s", (_name, make) => {
  test("retries a real HTTP 503, then succeeds", async () => {
    const server = startServer()
    try {
      const response = await make(liveNetwork)(server.url)
      expect(response.status).toBe(200)
      expect(server.requests()).toBe(2)
      expect(await response.json()).toEqual({ ok: true })
    } finally {
      await server.close()
    }
  })
})

test.each(implementations.filter(([name]) => name !== "original"))(
  "%s aborts a real in-flight fetch without retrying",
  async (_name, make) => {
    const server = startServer({ delayed: true })
    const controller = new AbortController()
    const pending = make(liveNetwork)(server.url, controller.signal).then(
      () => "completed",
      () => "cancelled",
    )
    try {
      await server.received
      controller.abort()
      expect(await pending).toBe("cancelled")
      expect(server.requests()).toBe(1)
    } finally {
      await server.close()
    }
  },
)

test.each([
  ["fetch-only", fetchOnly, true],
  ["typescript", plain, false],
] satisfies ReadonlyArray<readonly [string, typeof plain, boolean]>)(
  "%s backoff cancellation",
  async (_name, make, shouldFinishWait) => {
    const server = startServer()
    const controller = new AbortController()
    const waiting = Promise.withResolvers<void>()
    let finishedWait = false
    const request = make({
      fetch: liveNetwork.fetch,
      async sleep(ms, options) {
        waiting.resolve()
        await sleep(ms, options)
        finishedWait = true
      },
    })(server.url, controller.signal).then(
      () => "completed",
      () => "cancelled",
    )
    try {
      await waiting.promise
      controller.abort()
      expect(await request).toBe("cancelled")
      expect(finishedWait).toBe(shouldFinishWait)
      expect(server.requests()).toBe(1)
    } finally {
      await server.close()
    }
  },
)
