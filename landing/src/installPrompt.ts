/** Chrome's and Edge's own event: the browser can install the site, and shows its dialog when asked. */
type InstallEvent = Event & { prompt(): Promise<unknown> }

/** 'ready': the browser offers to install it. 'installed': it already is. 'no': it has to be done from the browser's own menu. */
export type InstallState = 'no' | 'ready' | 'installed'

/**
 * Whether the web app can be installed from a button of ours, as the browser says so on `target` (the window).
 * Browsers that never say it (Firefox, Safari) stay at 'no', and so does one where the app is installed already.
 */
export function watchInstall(target: EventTarget, installed = false) {
  let event: InstallEvent | null = null
  let state: InstallState = installed ? 'installed' : 'no'
  const listeners = new Set<() => void>()
  const set = (next: InstallState) => {
    state = next
    for (const listener of listeners) listener()
  }
  target.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // no banner of the browser's own on a phone: the button asks
    event = e as InstallEvent
    set('ready')
  })
  target.addEventListener('appinstalled', () => {
    event = null
    set('installed')
  })
  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    /** The browser's dialog. An event asks only once: after a "no", the way left is the browser's menu. */
    async ask() {
      const asked = event
      if (!asked) return
      event = null
      set('no')
      await asked.prompt().catch(() => {})
    },
  }
}
