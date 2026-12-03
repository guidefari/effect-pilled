import { HttpError, NetworkError, retryable } from "../shared/errors.ts"

export async function getWithRetry(url: string): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url).catch((error: unknown) => {
        throw new NetworkError("Fetch failed", { cause: error })
      })

      if (!response.ok) {
        throw new HttpError(response.status)
      }

      return response
    } catch (error: unknown) {
      if (!retryable(error) || attempt === 3) {
        throw error
      }

      const delay = Math.random() * 250 * 2 ** attempt
      await new Promise((resolve) => {
        setTimeout(resolve, delay)
      })
    }
  }
}
