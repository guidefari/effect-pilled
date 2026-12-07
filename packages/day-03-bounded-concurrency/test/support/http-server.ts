export function startServer() {
  const received: Array<string> = []
  const aborted: Array<string> = []
  const abortWatchers = new Map<string, () => void>()
  const gates = new Map<string, () => void>()
  const watchers = new Map<string, () => void>()
  let open = false
  let failurePath: string | null = null
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const path = new URL(request.url).pathname
      await new Promise<void>((resolve) => {
        const release = () => {
          request.signal.removeEventListener("abort", abort)
          gates.delete(path)
          resolve()
        }
        const abort = () => {
          aborted.push(path)
          abortWatchers.get(path)?.()
          release()
        }
        gates.set(path, release)
        request.signal.addEventListener("abort", abort, { once: true })
        received.push(path)
        watchers.get(path)?.()
        if (open || request.signal.aborted) {
          release()
        }
      })
      return new Response("ok", { status: path === failurePath ? 503 : 200 })
    },
  })
  return {
    origin: server.url.origin,
    received,
    aborted,
    waitForAbort: (path: string) =>
      aborted.includes(path)
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            abortWatchers.set(path, resolve)
          }),
    waitFor: (path: string) =>
      received.includes(path)
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            watchers.set(path, resolve)
          }),
    release: (path: string) => {
      const release = gates.get(path)
      if (!release) {
        throw new Error(`No pending request: ${path}`)
      }
      release()
    },
    fail: (path: string) => {
      failurePath = path
    },
    releaseAll: () => {
      open = true
      for (const release of gates.values()) {
        release()
      }
    },
    close: () => server.stop(true),
  }
}
