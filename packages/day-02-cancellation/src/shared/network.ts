export interface Init {
  readonly signal?: AbortSignal | undefined
}

export interface Network {
  readonly fetch: (url: string, init?: Init) => Promise<Response>
  readonly sleep: (ms: number, init?: Init) => Promise<void>
}

export function sleep(ms: number, { signal }: Init = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted()
    const abort = () => {
      clearTimeout(timer)
      signal?.removeEventListener("abort", abort)
      reject(signal?.reason)
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort)
      resolve()
    }, ms)
    signal?.addEventListener("abort", abort, { once: true })
  })
}

export const liveNetwork: Network = {
  fetch: (url, options) => fetch(url, { signal: options?.signal ?? null }),
  sleep,
}
