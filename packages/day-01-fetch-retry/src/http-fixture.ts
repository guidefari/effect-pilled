export function startServer(statuses: ReadonlyArray<number>, body = '{"ok":true}') {
  let requests = 0
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      const status = statuses[Math.min(requests, statuses.length - 1)] ?? 200
      requests++

      return new Response(body, { status })
    },
  })

  return {
    url: server.url.href,
    requests: () => requests,
    close: () => server.stop(true),
  }
}
