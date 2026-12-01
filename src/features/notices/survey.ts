import { readJSON, writeJSON } from '@/shared/lib/storage'
import type { Lang } from '@/i18n'
import { IDEA_MAX, USES } from '../../../worker/feedback'

export { IDEA_MAX, USES }
export type Use = (typeof USES)[number]

export const SURVEY_KEY = 'focus-space:survey'
/** The invitation waits until this launch, so a first visit is never interrupted. */
const SHOW_ON_LAUNCH = 3

type SurveyState = { launches: number; shown: boolean }

const read = (): SurveyState => {
  const v = readJSON(SURVEY_KEY) as Partial<SurveyState> | null
  return { launches: typeof v?.launches === 'number' ? v.launches : 0, shown: v?.shown === true }
}

/** Counts this launch and says whether the invitation shows now. It shows once ever: seen counts as answered. */
export function takeSurveyTurn(): boolean {
  const state = read()
  if (state.shown) return false
  const launches = state.launches + 1
  const show = launches >= SHOW_ON_LAUNCH
  writeJSON(SURVEY_KEY, { launches, shown: show })
  return show
}

let turn: boolean | undefined
/**
 * takeSurveyTurn, once per page load (StrictMode and remounts must not count extra launches).
 * `?survey` in the address opens it anyway: a link to share, and how to look at it while developing.
 */
export const surveyThisLaunch = (): boolean =>
  (turn ??= new URLSearchParams(location.search).has('survey') || takeSurveyTurn())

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
