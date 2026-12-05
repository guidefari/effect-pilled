# Effect-pilled

Runnable examples for the daily Effect posts. One problem, plain TypeScript first, then Effect.

## Run

Requires Bun 1.4.4.

```sh
bun install --frozen-lockfile
bun run demo:day-01
bun run check
```

The demo starts a temporary loopback server, makes each implementation recover from two HTTP 503 responses, and closes the server. It needs no API keys or external services.

## Day 1: fetch and retries

Workspace: [`packages/day-01-fetch-retry`](packages/day-01-fetch-retry).

```text
packages/day-01-fetch-retry/
├── src/
│   ├── plain/
│   │   └── fetch-with-retry.ts
│   ├── effect/
│   │   ├── fetch.ts
│   │   ├── retry-policy.ts
│   │   └── retry-policy.test.ts
│   └── shared/
│       └── errors.ts
├── demo/
│   └── main.ts
└── test/
    ├── fetch-retry.test.ts
    └── support/
        └── http-server.ts
```

Compare [`plain/fetch-with-retry.ts`](packages/day-01-fetch-retry/src/plain/fetch-with-retry.ts) with [`effect/fetch.ts`](packages/day-01-fetch-retry/src/effect/fetch.ts). The Effect schedule lives beside its implementation in [`effect/retry-policy.ts`](packages/day-01-fetch-retry/src/effect/retry-policy.ts).

[`demo/main.ts`](packages/day-01-fetch-retry/demo/main.ts) runs the comparison. The shared HTTP behavior checks live in [`test/fetch-retry.test.ts`](packages/day-01-fetch-retry/test/fetch-retry.test.ts); test-only server plumbing stays out of `src`.

Both examples use the same policy:

- Idempotent GET requests.
- At most three retries after the initial attempt.
- Retry rejected fetches and HTTP 502, 503, and 504.
- Full-jitter exponential backoff: random delays below 250ms, 500ms, then 1s.
- Other HTTP errors fail immediately.
- Read and validate response data after the retry operation.

The plain helper's caller cannot choose a different retry count or delay. TypeScript can support that; we would have to design and implement the configuration API. Effect already supplies the retry and schedule combinators:

```ts
import { Effect } from "effect"
import { get } from "@effect-pilled/day-01-fetch-retry/effect"
import { retryPolicy } from "@effect-pilled/day-01-fetch-retry/effect/retry-policy"
import { retryable } from "@effect-pilled/day-01-fetch-retry/errors"

const response = await Effect.runPromise(
  get("https://example.com").pipe(Effect.retry({ schedule: retryPolicy, while: retryable })),
)
```

Alternatively, compose `get(url)` with `Effect.retry({ times: 1, while: retryable })` for one immediate retry, without modifying `get`.

These are focused examples, not drop-in production wrappers. They omit caller cancellation, deadlines, `Retry-After`, URL validation, and discarded HTTP error-body cleanup. Rejected fetches include failures such as invalid URLs, not just network outages. Do not apply this policy blindly to writes.

## Day 2: cancellation

[Read the post](https://guidefari.com/effect-pilled-day-2-cancellation/) · [Browse and run the code](packages/day-02-cancellation).

Start with a request that ignores cancellation, add the signal to fetch, then make the retry wait cancellable too. The Effect version interrupts the whole operation. The workspace also includes imports, concurrent work and background refresh examples.

```sh
bun run demo:day-02
```

## Day 3: bounded concurrency

Workspace: [`packages/day-03-bounded-concurrency`](packages/day-03-bounded-concurrency).

```sh
bun run demo:day-03
```

Compare a TypeScript async worker pool with bounded `Effect.forEach`. Both retain
a slot through fetch and save and stop admission on cancellation or failure.
The TypeScript pool waits for worker promises to settle. Effect interrupts its
children, but `tryPromise` only aborts a wrapped promise's signal; it doesn't await
that promise's cleanup. The demo and behaviour tests use a local HTTP server.

## Structure

Bun workspaces, strict TypeScript, Oxlint with `@cloudflare/oxlint-config`, Oxfmt, and `@effect/vitest`. Effect and its testing integration are pinned together at 4.2.0. Each day has its own workspace.

Reference decisions:

- [`here_hugo` at `2de9c5e`](https://github.com/guidefari/here_hugo/tree/2de9c5e6619d5cd94783f1fbd6bd90c6cf52911b): Bun workspace scripts and colocated Effect tests. That checkout used Effect 4.1.7; these examples use the independently checked stable 4.2.0 release.
- [Rat Stack's behavior-testing guide](https://ratstack.sh/skills/test-behaviour): test through real seams and prove timing separately. Its application and deployment scaffolding are not part of this repository.
- [Rat Stack's domain-organization guide](https://ratstack.sh/lore/structure-effect-by-domain): group related behavior and separate entrypoints from implementations. Each day is the topic boundary; the plain and Effect folders make the comparison navigable without introducing more packages.
- [Cloudflare's Oxlint configuration](https://github.com/cloudflare/oxlint-config): maintained lint preset recommended by anti-slop upstream.
