import { Effect, Schedule } from "effect"

export interface Track {
  readonly id: string
}

export interface ImportSteps {
  readonly readExport: Effect.Effect<ReadonlyArray<Track>, Error>
  readonly validateTracks: (
    tracks: ReadonlyArray<Track>,
  ) => Effect.Effect<ReadonlyArray<Track>, Error>
  readonly saveTracks: (tracks: ReadonlyArray<Track>) => Effect.Effect<void, Error>
}

export const importTracks = ({ readExport, validateTracks, saveTracks }: ImportSteps) =>
  Effect.gen(function* () {
    const tracks = yield* readExport
    const validated = yield* validateTracks(tracks)
    yield* saveTracks(validated)
  })

export const loadProducts = <A, E>(
  productIds: ReadonlyArray<string>,
  getProduct: (id: string) => Effect.Effect<A, E>,
) => Effect.forEach(productIds, getProduct, { concurrency: 2 })

export const refreshProducts = <A, E>(getProducts: Effect.Effect<A, E>) =>
  getProducts.pipe(Effect.repeat(Schedule.spaced("30 seconds")))
