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

// Any open dialog or panel, modal or not (Settings and the account menu are plain role="dialog" panels).
const dialogOpen = () => !!document.querySelector('[role="dialog"], .m-sheet-root')
// The breathing guide of a break, a session with an end or with sound, and a guided meditation are followed without touching anything, and none survives a reload.
const breathing = () => !!document.querySelector('.br-head, .br-voice, .br[data-session]')

/**
 * A podcast or video in the link card that may be playing. A YouTube embed tells us (its pause shield is up while
 * it plays); any other embed can't be seen into, so it counts once the person has clicked into it this session.
 */
let podcastTouched = false
const touchPodcast = () => {
  if (document.activeElement?.classList.contains('pod-frame')) podcastTouched = true
}
const podcastPlaying = () => {
  // some browsers (iOS Safari) don't blur the window on a tap into the iframe, but its frame still becomes active
  touchPodcast()
  return !!document.querySelector('.pod-shield') || (podcastTouched && !!document.querySelector('.pod-frame'))
}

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
    let idle: ReturnType<typeof setTimeout>
    const go = () => {
      if (typing() || dialogOpen() || breathing() || podcastPlaying() || recentlyReloaded()) {
        // not now: try again after another quiet spell instead of waiting for the next touch
        clearTimeout(idle)
        idle = setTimeout(go, IDLE_MS)
        return
      }
      try {
        sessionStorage.setItem(GUARD_KEY, String(Date.now()))
      } catch {
        // no storage: the reload still happens, just without the loop guard
      }
      location.reload()
    }
    idle = setTimeout(go, IDLE_MS)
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

  // Watched from the start, before any update shows up: clicking into a cross-origin embed moves the focus to its
  // iframe, so the window blurs with the frame active.
  useEffect(() => {
    addEventListener('blur', touchPodcast)
    return () => removeEventListener('blur', touchPodcast)
  }, [])

  return null
}
