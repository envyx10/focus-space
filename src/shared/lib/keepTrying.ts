const FIRST_MS = 2000
const MAX_MS = 60_000

/**
 * Runs `work` until it gets through once: again after a while (longer each time), and at once when the connection is back
 * or the tab comes to the front. Returns how to stop.
 */
export function keepTrying(work: () => Promise<void>): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  let tries = 0
  let busy = false
  let over = false
  const stop = () => {
    over = true
    clearTimeout(timer)
    removeEventListener('online', now)
    document.removeEventListener('visibilitychange', onVisible)
  }
  const run = async () => {
    if (busy || over) return
    busy = true
    clearTimeout(timer)
    try {
      await work()
      stop()
    } catch {
      if (!over) timer = setTimeout(() => void run(), Math.min(MAX_MS, FIRST_MS * 2 ** tries++))
    }
    busy = false
  }
  const now = () => {
    tries = 0
    void run()
  }
  const onVisible = () => document.visibilityState === 'visible' && now()
  addEventListener('online', now)
  document.addEventListener('visibilitychange', onVisible)
  void run()
  return stop
}
