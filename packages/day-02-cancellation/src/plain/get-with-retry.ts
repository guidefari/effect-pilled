import { HttpError, NetworkError, retryable } from "../shared/errors"
import type { Network } from "../shared/network"

export const make = ({ fetch, sleep }: Network) =>
  async function getWithRetry(url: string, signal?: AbortSignal): Promise<Response> {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(url, { signal }).catch((error: unknown) => {
          throw new NetworkError("Fetch failed", { cause: error })
        })
        if (!response.ok) {
          throw new HttpError(response.status)
        }
        return response
      } catch (error) {
        signal?.throwIfAborted()
        if (!retryable(error)) {
          throw error
        }
        if (attempt === 3) {
          throw error
        }
        await sleep(3000, { signal })
      }
    }
  }
