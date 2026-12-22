import type { T } from '@/i18n'

/** The sleep timer's choices, in minutes. */
export const SLEEP_MINUTES = [15, 30, 45, 60, 90] as const
/** The last stretch before the end, in which the sound goes down to silence. */
export const SLEEP_FADE_MS = 45_000

/**
 * How loud everything plays with `remainingMs` left: untouched until the fade, then down to silence. Squared, because
 * loudness is not linear in gain: a straight line sounds unchanged for most of the fade and then drops at the end.
 */
export function sleepGain(remainingMs: number): number {
  const x = Math.min(1, Math.max(0, remainingMs / SLEEP_FADE_MS))
  return x * x
}

/** Minutes left as people say them, rounded up: never "0 min" while the sound is still on. */
export const sleepMinutesLeft = (remainingMs: number): number => Math.max(1, Math.ceil(remainingMs / 60_000))

/** "Turns off in 23 min", or that it is already going down. */
export function sleepText(t: T, remainingMs: number): string {
  return remainingMs <= SLEEP_FADE_MS ? t('sleep.fading') : t('sleep.left', { n: sleepMinutesLeft(remainingMs) })
}
