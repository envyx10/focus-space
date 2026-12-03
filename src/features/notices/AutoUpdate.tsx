import { useEffect } from 'react'
import { useUpdateAvailable } from './useUpdateAvailable'

/** How long the screen must be left alone, while still in front, before it reloads into the new version. */
export const IDLE_MS = 2 * 60_000
/** Never reload twice within this time: if the server keeps serving an old copy, it must not loop. */
const GUARD_MS = 10 * 60_000
const GUARD_KEY = 'focus-space:auto-reload'

/** A field the person has typed something in: reloading now could lose it. */
function typing(): boolean {
  const a = document.activeElement
  if (!(a instanceof HTMLElement)) return false
  if (a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement) return a.value.trim() !== ''
  return a.isContentEditable && (a.textContent ?? '').trim() !== ''
}

const dialogOpen = () => !!document.querySelector('[role="dialog"][aria-modal="true"], .m-sheet-root')

function recentlyReloaded(): boolean {
  try {
    return Date.now() - Number(sessionStorage.getItem(GUARD_KEY)) < GUARD_MS
  } catch {
    return false
  }
}

/**
 * Loads a new version by itself, so nobody has to notice the "new version" pill and press it. Tasks, prefs and the
 * timer are saved as they change, so a reload loses nothing; what it would cut is sound, so it waits while the timer
 * runs or something is playing (`busy`: the pill stays for those). It reloads when the tab is out of sight, or has been
 * left alone for a couple of minutes, and never over a dialog or a half-typed field.
 */
export default function AutoUpdate({ busy, current }: { busy: boolean; current?: string }) {
  const available = useUpdateAvailable(current)

  useEffect(() => {
    if (!available || busy) return
    const go = () => {
      if (typing() || dialogOpen() || recentlyReloaded()) return
      try {
        sessionStorage.setItem(GUARD_KEY, String(Date.now()))
      } catch {
        // no storage: the reload still happens, just without the loop guard
      }
      location.reload()
    }
    let idle = setTimeout(go, IDLE_MS)
    const poke = () => {
      clearTimeout(idle)
      idle = setTimeout(go, IDLE_MS)
    }
    const onVisibility = () => document.hidden && go()
    const events = ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const
    events.forEach((e) => addEventListener(e, poke, { passive: true }))
    document.addEventListener('visibilitychange', onVisibility)
    if (document.hidden) go()
    return () => {
      clearTimeout(idle)
      events.forEach((e) => removeEventListener(e, poke))
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [available, busy])

  return null
}
