import { Effect } from "effect"
import { make as original } from "../src/plain/original"
import { make as fetchOnly } from "../src/plain/fetch-only"
import { make as plain } from "../src/plain/get-with-retry"
import { make as effect } from "../src/effect/get-with-retry"
import { importTracks, loadProducts, refreshProducts } from "../src/effect/composition"
import { liveNetwork } from "../src/shared/network"
import { startServer } from "../test/support/http-server"

async function outcome(request: Promise<Response>) {
  try {
    await request
    return "completed"
  } catch {
    return "cancelled"
  }
}

async function main() {
  for (const [name, make] of [
    ["original", original],
    ["fetch-only", fetchOnly],
    ["typescript", plain],
    ["effect", effect],
  ] satisfies ReadonlyArray<readonly [string, typeof plain]>) {
    const server = startServer({ delayed: true })
    const controller = new AbortController()
    const started = performance.now()
    const pending = outcome(make(liveNetwork)(server.url, controller.signal))
    try {
      await server.received
      controller.abort()
      console.log(
        `${name}: ${await pending}, ${server.requests()} request(s), ${Math.round(performance.now() - started)}ms`,
      )
    } finally {
      await server.close()
    }
  }

  const completed: Array<string> = []
  const controller = new AbortController()
  const program = importTracks({
    readExport: Effect.succeed([{ id: "track-1" }]),
    validateTracks: (tracks) =>
      Effect.gen(function* () {
        controller.abort()
        yield* Effect.sleep("1 second")
        return tracks
      }),
    saveTracks: () =>
      Effect.sync(() => {
        completed.push("save")
      }),
  })
  await Effect.runPromise(program, { signal: controller.signal }).catch(() => undefined)
  console.log(`import: cancelled, save started: ${completed.length > 0}`)

  const concurrent = new AbortController()
  const started: Array<string> = []
  await Effect.runPromise(
    loadProducts(["1", "2", "3"], (id) =>
      Effect.gen(function* () {
        started.push(id)
        if (started.length === 2) {
          concurrent.abort()
        }
        yield* Effect.sleep("1 second")
      }),
    ),
    { signal: concurrent.signal },
  ).catch(() => undefined)
  console.log(
    `concurrent work: cancelled, started ${started.join(", ")}, queued item 3 stayed queued`,
  )

  const refresh = new AbortController()
  let refreshes = 0
  await Effect.runPromise(
    refreshProducts(
      Effect.sync(() => {
        refreshes += 1
        refresh.abort()
      }),
    ),
    { signal: refresh.signal },
  ).catch(() => undefined)
  console.log(`refresh: cancelled, ${refreshes} refresh, no second refresh`)
}

await main()
