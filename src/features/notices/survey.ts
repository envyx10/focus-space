import type { Lang } from '@/i18n'
import { isRecord, readJSON, writeJSON } from '@/shared/lib/storage'
import { IDEA_MAX, USES } from '../../../worker/feedback'

export { IDEA_MAX, USES }
export type Use = (typeof USES)[number]

export const SURVEY_KEY = 'focus-space:survey'

/**
 * How loud the entry is. 'card' until the person closes it or sends an idea; then a small pill for good
 * ('sent' says thanks on it). It never disappears: there is always a way back to the form.
 */
export type EntryStage = 'card' | 'pill' | 'sent'

export function readStage(): EntryStage {
  const v = readJSON(SURVEY_KEY)
  return isRecord(v) && (v.stage === 'pill' || v.stage === 'sent') ? v.stage : 'card'
}

export const writeStage = (stage: EntryStage): void => writeJSON(SURVEY_KEY, { stage })

/** `?survey` in the address opens the form on load: a link to share, and how to look at it while developing. */
export const openedFromLink = (): boolean => new URLSearchParams(location.search).has('survey')

/** Posts an answer to the Worker (worker/index.ts). True when it was stored. */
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
