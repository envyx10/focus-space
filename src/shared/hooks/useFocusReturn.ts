import { useEffect, type RefObject } from 'react'
import { useLatest } from '@/shared/hooks/useLatest'

/** Puts the focus on `to` unless something else already holds it (nothing does when what held it left the page). */
export function focusIfLost(to: HTMLElement | null | undefined): void {
  const at = document.activeElement
  if (!at || at === document.body) to?.focus({ preventScroll: true })
}

/**
 * A panel that opens over the page (Settings): the focus moves into it, so Tab starts there and not behind it, and goes
 * back to what opened it when it closes. Not when the focus has already been put somewhere else (a click outside).
 * `fallback` takes it when the opener is gone.
 */
export function useFocusReturn(panel: RefObject<HTMLElement | null>, open: boolean, fallback?: () => HTMLElement | null | undefined): void {
  const last = useLatest(fallback)
  const orElse = () => last.current?.()
  const back = useLatest(orElse)
  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true })
    const takeBack = back.current
    return () => focusIfLost(opener && opener !== document.body && opener.isConnected ? opener : takeBack())
  }, [panel, open, back])
}
