/** After `load`, an idle moment is waited for this long at most: a page that never rests (the sphere, the snow) still gets its turn. */
const IDLE_MS = 2000

/**
 * How long to wait once the page has loaded, given how long that took: as long again, 2 s at least and 10 s at most.
 * After `load` the app still asks for what it shows next (the sphere, the typefaces of the clock), and on a slow
 * connection that takes about as long as the page did.
 */
export const settleDelay = (loadMs: number): number => Math.min(10_000, Math.max(2_000, Math.round(loadMs)))

/**
 * Runs `run` once the page has loaded, had time to fetch what it shows next, and the browser has an idle moment. For
 * work nobody is waiting for: the worker's downloads (the app's shell, 1.4 MB) started before the first paint and took
 * the connection from the page itself.
 */
export function whenSettled(run: () => void): void {
  const wait = () =>
    setTimeout(
      () => (typeof requestIdleCallback === 'function' ? requestIdleCallback(run, { timeout: IDLE_MS }) : run()), // no idle callbacks in Safari
      settleDelay(performance.now()),
    )
  if (document.readyState === 'complete') wait()
  else addEventListener('load', wait, { once: true })
}
