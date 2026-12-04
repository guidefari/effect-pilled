# Day 2: cancellation

[Read the walkthrough](https://guidefari.com/effect-pilled-day-2-cancellation/).

```sh
bun install --frozen-lockfile
bun run demo:day-02
bun run check
```

Run these from the repository root. No credentials or external services are needed.

## Compare

- [Original](src/plain/original.ts): cancellation is not connected.
- [Fetch only](src/plain/fetch-only.ts): the request stops, but the retry wait continues.
- [TypeScript](src/plain/get-with-retry.ts): the request and wait both observe the signal.
- [Effect](src/effect/get-with-retry.ts): the signal interrupts the operation, including the retry schedule.
- [Cancellable sleep](src/shared/network.ts): removes its timer and abort listener.

Each version allows three retries for fetch failures and HTTP 502/503/504. The fixed three-second wait makes cancellation visible. This is a simplified version of Day 1, without its tracing or configurable retry options.

The implementations accept a small network boundary so the browser walkthrough can supply its simulated network. The terminal demo and HTTP tests use real loopback HTTP.

## Beyond requests

[Composition examples](src/effect/composition.ts):

- Import tracks: cancellation during validation prevents saving.
- Concurrent requests: active children stop; queued items do not start.
- Background refresh: cancellation stops the wait before the next refresh.

[Run the examples](demo/main.ts). The import uses an in-memory track export, not a real database. [Effect clock tests](src/effect/composition.test.ts) verify interruption without waiting in real time.

Pass the browser's signal to `Effect.runPromise(program, { signal })`. Forward Effect's signal at Promise boundaries, as the fetch example does.
