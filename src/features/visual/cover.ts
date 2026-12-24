import { useSyncExternalStore } from 'react'

// A view drawn over the whole app (the notes full screen, the whiteboard) says so here, and the sphere and the snow under
// it rest: nobody sees them. App says it for the whiteboard, and pauses the sphere itself under the sign-in page, which
// has a sphere of its own.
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
