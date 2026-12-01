import type { Lang } from '@/i18n'
import { IDEA_MAX, USES } from '../../../worker/feedback'

export { IDEA_MAX, USES }
export type Use = (typeof USES)[number]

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
