/** What a phase asks for. `top` is the second, short in-breath of the sigh, on top of a full one. */
export type BreathPhase = 'in' | 'top' | 'hold' | 'out'

type Step = {
  phase: BreathPhase
  ms: number
  /** Size (0..1) the guide reaches at the end of the phase; a hold keeps the one it had. Every pattern ends empty. */
  to: number
}

export const TECHNIQUES = ['resonance', 'coherence', 'box', '478', 'sigh'] as const
export type Technique = (typeof TECHNIQUES)[number]

/**
 * Paced diaphragmatic breathing. The default, resonance, is about 6 breaths a minute: 4 s in through the nose, 6 s out
 * slowly through the mouth. This is the resonance-frequency rate used in clinical breathing and HRV-biofeedback
 * protocols (Lehrer & Gevirtz), and the longer out-breath is the part that brings the calming (parasympathetic)
 * response. The studies behind the others are cited in the app (break.src.*).
 */
export const INHALE_MS = 4000
export const EXHALE_MS = 6000

export const PATTERNS: Record<Technique, readonly Step[]> = {
  resonance: [
    { phase: 'in', ms: INHALE_MS, to: 1 },
    { phase: 'out', ms: EXHALE_MS, to: 0 },
  ],
  coherence: [
    { phase: 'in', ms: 5500, to: 1 },
    { phase: 'out', ms: 5500, to: 0 },
  ],
  box: [
    { phase: 'in', ms: 4000, to: 1 },
    { phase: 'hold', ms: 4000, to: 1 },
    { phase: 'out', ms: 4000, to: 0 },
    { phase: 'hold', ms: 4000, to: 0 },
  ],
  '478': [
    { phase: 'in', ms: 4000, to: 1 },
    { phase: 'hold', ms: 7000, to: 1 },
    { phase: 'out', ms: 8000, to: 0 },
  ],
  sigh: [
    { phase: 'in', ms: 3000, to: 0.75 },
    { phase: 'top', ms: 1000, to: 1 },
    { phase: 'out', ms: 6000, to: 0 },
  ],
}

export type Breath = {
  phase: BreathPhase
  /** Square size 0..1. */
  size: number
  /** Whole seconds left in this phase, for the countdown. */
  left: number
  /** Whole seconds this phase takes: one square each. */
  secs: number
  /** Breaths completed so far. */
  count: number
  /** Phases started so far: changes exactly when the phase does. */
  step: number
}

/**
 * Hand-off between the breathing guide and the particle sphere, which live in different React trees.
 * `sphere`: the sphere is animating (not calm mode, WebGL ok, motion allowed), so the guide can use it.
 * `size`: the guide's breath, 0..1, or null when no guide is open.
 * shortcut: a module-level singleton, fine for one sphere and one guide; a context if either ever multiplies.
 */
export const breathing: { sphere: boolean; size: number | null } = { sphere: false, size: null }

export const ease = (x: number) => 0.5 - Math.cos(Math.PI * x) / 2

export const cycleMs = (t: Technique) => PATTERNS[t].reduce((n, s) => n + s.ms, 0)

/** How long a session of `minutes` lasts: the nearest whole number of breaths, so it never cuts one. 0 never ends. */
export function sessionMs(t: Technique, minutes: number): number {
  if (minutes <= 0) return Infinity
  const cycle = cycleMs(t)
  return Math.max(1, Math.round((minutes * 60_000) / cycle)) * cycle
}

export function breathAt(ms: number, technique: Technique = 'resonance'): Breath {
  const steps = PATTERNS[technique]
  const cycle = cycleMs(technique)
  const t = Math.max(0, ms)
  const count = Math.floor(t / cycle)
  let c = t % cycle
  let i = 0
  let from = 0
  while (c >= steps[i].ms && i < steps.length - 1) {
    c -= steps[i].ms
    from = steps[i].to
    i++
  }
  const { phase, ms: long, to } = steps[i]
  return {
    phase,
    size: from + (to - from) * ease(c / long),
    left: Math.ceil((long - c) / 1000),
    secs: Math.ceil(long / 1000),
    count,
    step: count * steps.length + i,
  }
}
