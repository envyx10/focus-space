import type { Lang } from '@/i18n'
import { readJSON, writeJSON } from '@/shared/lib/storage'
import { IDEA_MAX, USES } from '../../../server/feedback'

export { IDEA_MAX, USES }
export type Use = (typeof USES)[number]

export const SURVEY_KEY = 'focus-space:survey'

/**
 * True on the first visit only, and it marks the visit as seen: the card above the clock is a one-time
 * invitation, never something that greets people every time (that reads as spam). Anything already stored
 * (an older stage, a later visit) means it has been seen.
 */
export function takeFirstVisit(): boolean {
  if (readJSON(SURVEY_KEY) !== null) return false
  writeJSON(SURVEY_KEY, { seen: true })
  return true
}

let first: boolean | undefined
/** takeFirstVisit, once per page load (StrictMode and remounts must not count as a second visit). */
export const isFirstVisit = (): boolean => (first ??= takeFirstVisit())

/** `?survey` in the address opens the form on load: a link to share, and how to look at it while developing. */
export const openedFromLink = (): boolean => new URLSearchParams(location.search).has('survey')

// The card, Settings and the ?survey link all open the one dialog SurveyHost keeps; it says when an idea is sent.
const bus = new EventTarget()
export const openSurvey = (): void => void bus.dispatchEvent(new Event('open'))
export function surveySent(): void {
  writeJSON(SURVEY_KEY, { seen: true, sent: true })
  bus.dispatchEvent(new Event('sent'))
}

/** Whether an idea was ever sent from this browser: Settings then thanks instead of asking again. */
export function hasSent(): boolean {
  const v = readJSON(SURVEY_KEY)
  return typeof v === 'object' && v !== null && 'sent' in v && v.sent === true
}
export function onSurvey(type: 'open' | 'sent', fn: () => void): () => void {
  bus.addEventListener(type, fn)
  return () => bus.removeEventListener(type, fn)
}

/** Posts an answer to the app's server (server/app.ts). True when it was stored. */
export async function sendFeedback(answer: { idea: string; uses: Use[]; lang: Lang; website: string }): Promise<boolean> {
  try {
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(answer),
    })
    return res.ok
  } catch {
    return false
  }
}
