/**
 * Calls fn every `ms`. A background tab throttles setInterval (Chrome: about once a minute after 5 min hidden),
 * which would delay the end of a phase or skip the sleep timer's fade; a worker's timer is not throttled that way.
 * shortcut: falls back to setInterval where Workers or blob: URLs are unavailable (tests, strict CSP).
 */
export function tick(fn: () => void, ms: number): () => void {
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`]))
    const worker = new Worker(url)
    URL.revokeObjectURL(url)
    worker.onmessage = fn
    return () => worker.terminate()
  } catch {
    const id = setInterval(fn, ms)
    return () => clearInterval(id)
  }
}
