# Effect-pilled examples

This is a teaching monorepo, not a production HTTP client library.

- Use Bun workspaces, exact dependency versions, and one `bun.lock`.
- Normal no-emit checks use the existing pinned plain `tsrs`. The tsconfig has no Effect plugin; the existing Rust type-aware Oxlint configuration is unchanged.
- Keep each day's examples in its own workspace.
- Group each day's source by implementation (`src/plain`, `src/effect`), with genuinely shared definitions in `src/shared`. Keep runnable entrypoints in `demo`, cross-implementation tests in `test`, and test-only servers in `test/support`. Colocate implementation-specific tests with their owner.
- Use `bun run check` and `bun run demo:day-01` before pushing.
- Keep comparisons honest: identical policies, no deliberate complexity in the plain version.
- The plain TypeScript example intentionally demonstrates exception-based fetch code. The Effect example exposes modeled failures in its typed error channel.
- Keep runtime-specific fixtures and entrypoints outside the request implementations.
- Test through real local HTTP servers. Do not patch globals, mock modules, or spy on methods.
- Use `@effect/vitest` for Effect tests and its clock services for deterministic timing claims.
- Do not add type assertions, `any`, prose code comments, infrastructure, or framework layers without a concrete need.
- Preserve the daily examples as readable examples rather than expanding them into a generic SDK.
