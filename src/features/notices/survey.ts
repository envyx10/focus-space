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

/**
 * Whether the survey's backend exists where this build runs: only the self-hosted build (`--mode server`, see
 * .env.server, used by the Dockerfile) has /api/feedback, plus dev. Elsewhere (Netlify) the survey stays hidden.
 */
export const FEEDBACK_ON = import.meta.env.DEV || import.meta.env.VITE_FEEDBACK === '1'

let first: boolean | undefined
/** takeFirstVisit, once per page load (StrictMode and remounts must not count as a second visit). */
export const isFirstVisit = (): boolean => (first ??= takeFirstVisit())
/** The invitation was closed or answered: it stays gone for the rest of the visit, even after remounts. */
export const dismissEntry = (): void => void (first = false)

let fromLink: boolean | undefined
/**
 * `?survey` in the address opens the form on load: a link to share, and how to look at it while developing.
 * Read once per page load and then taken out of the address, so a reload or a remount doesn't open it again.
 */
export function openedFromLink(): boolean {
  if (fromLink !== undefined) return false
  const params = new URLSearchParams(location.search)
  fromLink = params.has('survey')
  if (fromLink) {
    params.delete('survey')
    const query = params.toString()
    history.replaceState(history.state, '', `${location.pathname}${query ? `?${query}` : ''}${location.hash}`)
  }
  return fromLink
}

// The card, Settings and the ?survey link all open the one dialog SurveyHost keeps; it says when an idea is sent.
const bus = new EventTarget()
export const openSurvey = (): void => void bus.dispatchEvent(new Event('open'))
export function surveySent(): void {
  dismissEntry()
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

/**
 * Posts an answer to the app's server (server/app.ts). True when it was stored: the server's own `{ ok: true }`,
 * not just a 200, which a host without it (Netlify) answers with the SPA's index.html.
 */
export async function sendFeedback(answer: { idea: string; uses: Use[]; lang: Lang; website: string }): Promise<boolean> {
  try {
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(answer),
    })
    if (!res.ok) return false
    const body: unknown = await res.json()
    return typeof body === 'object' && body !== null && 'ok' in body && body.ok === true
  } catch {
    return false
  }
}
