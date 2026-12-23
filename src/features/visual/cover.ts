import { useSyncExternalStore } from 'react'

// A view drawn over the whole app (the notes, full screen) says so here, and the sphere under it rests: nobody sees it.
// The whiteboard and the sign-in page are known to App, which pauses it itself.
const bus = new EventTarget()
let covers = 0
const change = (by: number) => {
  covers += by
  bus.dispatchEvent(new Event('change'))
}

/** Call when a view that hides the scene opens (an effect's body); what it returns uncovers it (the effect's cleanup). */
export function coverScene(): () => void {
  change(1)
  let done = false
  return () => {
    if (done) return
    done = true
    change(-1)
  }
}

/** Whether something covers the scene right now. */
export function useSceneCovered(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      bus.addEventListener('change', onChange)
      return () => bus.removeEventListener('change', onChange)
    },
    () => covers > 0,
    () => false,
  )
}
