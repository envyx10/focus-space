import { isRecord } from '@/shared/lib/storage'
import { TECHNIQUES, type Technique } from './breath'

/** Session lengths in minutes; 0 is "Free", with no end. */
export const BREATH_MINUTES = [0, 1, 3, 5] as const

export type BreathPrefs = {
  technique: Technique
  minutes: number
  /** A soft tone follows the breath. */
  sound: boolean
  /** A short vibration on every phase, where the device has it. */
  vibrate: boolean
}

export const DEFAULT_BREATH: BreathPrefs = { technique: 'resonance', minutes: 0, sound: false, vibrate: false }

export function parseBreath(raw: unknown): BreathPrefs {
  const r = isRecord(raw) ? raw : {}
  return {
    technique: TECHNIQUES.includes(r.technique as Technique) ? (r.technique as Technique) : DEFAULT_BREATH.technique,
    minutes: (BREATH_MINUTES as readonly unknown[]).includes(r.minutes) ? (r.minutes as number) : DEFAULT_BREATH.minutes,
    sound: r.sound === true,
    vibrate: r.vibrate === true,
  }
}

/** What the guide needs from the app, the same from its three doors (both shells' Breathe view and the break invite). */
export type BreathSetup = {
  prefs: BreathPrefs
  onChange: (patch: Partial<BreathPrefs>) => void
  /** "Mute all" covers the guide's tone too. */
  muted: boolean
  audio: () => AudioContext | null
  onDuck: (on: boolean) => void
  onTime: (ms: number) => void
}

const noop = () => {}
export const NO_SETUP: BreathSetup = { prefs: DEFAULT_BREATH, onChange: noop, muted: false, audio: () => null, onDuck: noop, onTime: noop }
