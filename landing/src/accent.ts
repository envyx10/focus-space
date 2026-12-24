import { useSyncExternalStore } from 'react'
import { ACCENT_NAMES, DEFAULT_ACCENT, onAccent, type ACCENTS } from '@/features/prefs/accent'
import { field } from '~/field/scenes'
import { tr } from '~/i18n'

/** The name of one of the app's quick accents, in the page's language. */
export const accentName = (hex: (typeof ACCENTS)[number]): string => tr(ACCENT_NAMES[hex].es, ACCENT_NAMES[hex].en)

let current: string = DEFAULT_ACCENT
const listeners = new Set<() => void>()

/** Repaints the whole page in another accent, as the app's Settings do: the CSS and the particles take it. */
export function setAccent(hex: string) {
  current = hex
  const root = document.documentElement.style
  root.setProperty('--accent', hex)
  root.setProperty('--on-accent', onAccent(hex))
  field.accent = hex
  listeners.forEach((l) => l())
}

export function useAccent(): string {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => current,
  )
}
