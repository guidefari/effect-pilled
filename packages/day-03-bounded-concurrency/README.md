# Day 3: bounded concurrency

Eight products, three work slots. Each product is fetched, then saved.

```sh
bun run demo:day-03
bun run check
```

Compare `src/plain/import-products.ts` with `src/effect/import-products.ts`.
Both retain a slot until the whole product operation finishes. Both stop admission
and signal active work on failure or cancellation. Both wait for active imports
to stop before returning. The TypeScript pool uses `Promise.allSettled`. The Effect
version runs native Effects, so `forEach` cancels its running imports and waits
for their cleanup. Its HTTP operations use Effect's HTTP client.

The Effect implementation returns an `Effect`. `src/effect/run.ts` supplies the
caller signal at the `Effect.runPromise` boundary.

The demo uses a temporary loopback HTTP server and needs no credentials. Its
200ms fetch and 100ms save waits keep the terminal run short. The browser
walkthrough uses 2s and 1s for reading, with those values stated on screen.

Cross-implementation tests use real HTTP requests and explicit response gates,
not network mocks or timing guesses.

These are in-process examples, not a durable job system. Completed saves are not
undone by cancellation. Retry-safe writes, partial successes, rate limiting,
pipeline queues and process recovery are separate concerns.
