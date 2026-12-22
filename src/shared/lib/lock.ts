/**
 * Runs `work` while no other tab (nor another call in this one) runs something under the same name. `alone` tells it
 * whether that is so: browsers without locks run it at once.
 */
export function withLock<T>(name: string, work: (alone: boolean) => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  return locks ? (locks.request(`focus-space:${name}`, () => work(true)) as Promise<T>) : work(false)
}
