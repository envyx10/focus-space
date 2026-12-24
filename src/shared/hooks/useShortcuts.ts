import { useEffect } from 'react'
import { useLatest } from '@/shared/hooks/useLatest'

export type ShortcutHandlers = {
  /** Space on something that isn't a control. */
  toggleTimer: () => void
  newTask: () => void
  board: () => void
  mute: () => void
  calm: () => void
  immersive: () => void
  settings: () => void
  escape: () => void
}

const TYPING = new Set(['TEXTAREA', 'SELECT'])
// Inputs you don't type into: after clicking a switch or slider the focus stays there, and the app keys must still work.
const NOT_TEXT = new Set(['checkbox', 'radio', 'range', 'button', 'submit', 'file', 'color'])

/** True when a key press belongs to the thing being typed into, not to the app. */
export function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLInputElement | null
  if (!el) return false
  if (el.tagName === 'INPUT') return !NOT_TEXT.has(el.type)
  return TYPING.has(el.tagName) || el.isContentEditable
}

const CONTROL = new Set(['BUTTON', 'A', 'INPUT'])
const CONTROL_ROLE = new Set(['slider', 'checkbox'])

/**
 * App-wide keys. They never fire while typing, with a modifier held, or (for Space) on a button or slider the keyboard
 * walked to, so a browser shortcut or a normal keyboard activation is never hijacked. A control that only has the focus
 * because it was clicked is no reason to keep Space from the timer. `letters` off leaves only Space and Escape.
 */
export function useShortcuts(handlers: ShortcutHandlers, letters = true): void {
  const ref = useLatest(handlers)
  const lettersRef = useLatest(letters)

  useEffect(() => {
    // Whether the focus is where the keyboard put it (Tab, an arrow key in a list) or where a click left it: decided
    // when the focus moves, by what was used last. Until a pointer is used, the keyboard.
    let byKeyboard = true
    let pointerLast = false
    const onPointer = () => (pointerLast = true)
    const onAnyKey = () => (pointerLast = false)
    const onFocus = () => (byKeyboard = !pointerLast)
    // Space pressed for the timer on a clicked button: letting the key go must not press that button too.
    const swallow = (e: KeyboardEvent) => {
      if (e.key !== ' ') return
      e.preventDefault()
      removeEventListener('keyup', swallow, true)
    }
    const onKey = (e: KeyboardEvent) => {
      // e.repeat: a held key would toggle the timer, fullscreen or mute dozens of times a second.
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (isTypingTarget(e.target)) return
      // A modal that owns the keyboard (the ideas survey) is open: its keys must not act on the app behind it.
      if (document.querySelector('[data-block-shortcuts]')) return
      const h = ref.current
      if (e.key === 'Escape') return h.escape()
      if (e.key === ' ') {
        const el = e.target as HTMLElement | null
        const control = !!el && (CONTROL.has(el.tagName) || CONTROL_ROLE.has(el.getAttribute('role') ?? ''))
        if (control && byKeyboard) return
        e.preventDefault()
        if (control) addEventListener('keyup', swallow, true)
        return h.toggleTimer()
      }
      if (!lettersRef.current) return
      switch (e.key.toLowerCase()) {
        case 'n':
          e.preventDefault()
          return h.newTask()
        case 'd':
          e.preventDefault() // the board opens with the focus on it: the letter must not reach Excalidraw
          return h.board()
        case 'm':
          return h.mute()
        case 'c':
          return h.calm()
        case 'f':
          return h.immersive()
        case '?':
          return h.settings()
      }
    }
    addEventListener('keydown', onKey)
    addEventListener('keydown', onAnyKey, true)
    addEventListener('pointerdown', onPointer, true)
    addEventListener('focusin', onFocus, true)
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('keydown', onAnyKey, true)
      removeEventListener('pointerdown', onPointer, true)
      removeEventListener('focusin', onFocus, true)
      removeEventListener('keyup', swallow, true)
    }
  }, [ref, lettersRef])
}
