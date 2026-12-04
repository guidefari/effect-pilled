import { sleep } from "../../src/shared/network"

export function startServer({ delayed = false } = {}) {
  let requests = 0
  const received = Promise.withResolvers<void>()
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      requests += 1
      const number = requests
      received.resolve()
      if (delayed) {
        try {
          await sleep(1000, { signal: request.signal })
        } catch {
          return new Response(null, { status: 499 })
        }
      }
      return new Response('{"ok":true}', { status: number === 1 ? 503 : 200 })
    },
  })
  return {
    url: server.url.href,
    received: received.promise,
    requests: () => requests,
    close: () => server.stop(true),
  }
}
