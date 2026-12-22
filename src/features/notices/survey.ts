import type { Lang } from '@/i18n'
import { readJSON, writeJSON } from '@/shared/lib/storage'
import { IDEA_MAX, USES } from '../../../server/feedback'

export { IDEA_MAX, USES }
export type Use = (typeof USES)[number]

export const SURVEY_KEY = 'focus-space:survey'

/** How long someone new uses the app before being asked: a first-time visitor has nothing to say yet. */
export const SURVEY_WAIT = 24 * 60 * 60 * 1000

/**
 * Whether this browser used Focus/Space before this version: it has something of ours stored besides the survey's
 * own key. Read once, when the module loads, before the app writes its first prefs or tasks.
 */
function usedBefore(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith('focus-space:') && key !== SURVEY_KEY) return true
    }
  } catch {
    // Storage blocked: treat as new, so nobody is asked on a visit we can't remember.
  }
  return false
}
const returning = usedBefore()

/**
 * Whether to show the invitation above the clock on this visit, and if so marks it as shown: it appears once,
 * never on every visit (that reads as spam).
 * - Someone who used the app before this version sees it on their first visit after the update.
 * - Someone new sees it on their first visit after a day of using it, not when they have only just arrived.
 * Anything already stored that isn't a pending start date (an older `{ seen }`, a send) means it was shown.
 */
export function takeInvite(now = Date.now(), usedEarlier = returning): boolean {
  const v = readJSON(SURVEY_KEY)
  if (v === null) {
    if (usedEarlier) {
      writeJSON(SURVEY_KEY, { seen: true })
      return true
    }
    writeJSON(SURVEY_KEY, { since: now })
    return false
  }
  if (typeof v !== 'object' || 'seen' in v || 'sent' in v || !('since' in v) || typeof v.since !== 'number') return false
  if (now - v.since < SURVEY_WAIT) return false
  writeJSON(SURVEY_KEY, { seen: true })
  return true
}

/**
 * Whether the survey shows: in dev, and where the server says it takes answers (SURVEY=1 there puts this tag in
 * index.html, see server/app.ts). Netlify and a self-hosted copy that didn't ask for it stay without it.
 */
export const FEEDBACK_ON = import.meta.env.DEV || document.querySelector('meta[name="focus-space-survey"]') !== null

let first: boolean | undefined
/** takeInvite, once per page load (StrictMode and remounts must not count as a second visit). */
export const isFirstVisit = (): boolean => (first ??= takeInvite())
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

/** Whether this page was opened through the ?survey link, without taking it out of the address (see openedFromLink). */
export const cameForSurvey = (): boolean => FEEDBACK_ON && (fromLink ?? new URLSearchParams(location.search).has('survey'))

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
