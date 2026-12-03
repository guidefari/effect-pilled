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

| File                                                                               | Purpose                                                        |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| [`src/plain.ts`](packages/day-01-fetch-retry/src/plain.ts)                         | Native fetch with a hard-coded retry loop                      |
| [`src/effect.ts`](packages/day-01-fetch-retry/src/effect.ts)                       | One fetch operation and a separately composable retry schedule |
| [`src/errors.ts`](packages/day-01-fetch-retry/src/errors.ts)                       | Shared failure categories and retry decision                   |
| [`src/demo.ts`](packages/day-01-fetch-retry/src/demo.ts)                           | Runnable comparison                                            |
| [`src/fetch-retry.test.ts`](packages/day-01-fetch-retry/src/fetch-retry.test.ts)   | Real HTTP behavior checks                                      |
| [`src/retry-policy.test.ts`](packages/day-01-fetch-retry/src/retry-policy.test.ts) | Schedule timing and retry-limit checks                         |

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
import { get, retryPolicy } from "@effect-pilled/day-01-fetch-retry/effect"
import { retryable } from "@effect-pilled/day-01-fetch-retry/errors"

const response = await Effect.runPromise(
  get("https://example.com").pipe(Effect.retry({ schedule: retryPolicy, while: retryable })),
)
```

Alternatively, compose `get(url)` with `Effect.retry({ times: 1, while: retryable })` for one immediate retry, without modifying `get`.

These are focused examples, not drop-in production wrappers. They omit caller cancellation, deadlines, `Retry-After`, URL validation, and discarded HTTP error-body cleanup. Rejected fetches include failures such as invalid URLs, not just network outages. Do not apply this policy blindly to writes.

## Structure

Bun workspaces, strict TypeScript, Oxlint with `@cloudflare/oxlint-config`, Oxfmt, and `@effect/vitest`. Effect and its testing integration are pinned together at 4.2.0. There is one workspace today; no app framework, task orchestrator, or deployment stack is needed.

Reference decisions:

- [`here_hugo` at `2de9c5e`](https://github.com/guidefari/here_hugo/tree/2de9c5e6619d5cd94783f1fbd6bd90c6cf52911b): Bun workspace scripts and colocated Effect tests. That checkout used Effect 4.1.7; these examples use the independently checked stable 4.2.0 release.
- [Rat Stack's behavior-testing guide](https://ratstack.sh/skills/test-behaviour): test through real seams and prove timing separately. Its application and deployment scaffolding are not part of this repository.
- [Cloudflare's Oxlint configuration](https://github.com/cloudflare/oxlint-config): maintained lint preset recommended by anti-slop upstream.
