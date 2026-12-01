/** The features a person can tick in the survey; anything else in `uses` is dropped. */
export const USES = ['timer', 'tasks', 'radio', 'sounds', 'podcast', 'visuals'] as const

export const IDEA_MAX = 2000

export type Feedback = { idea: string; uses: string[]; lang: string }

/** A cleaned answer, or an error code. `website` is a honeypot: people never see it, bots fill it. */
export function parseFeedback(body: unknown): Feedback | 'invalid' | 'spam' {
  if (typeof body !== 'object' || body === null) return 'invalid'
  const b = body as Record<string, unknown>
  if (typeof b.website === 'string' && b.website !== '') return 'spam'
  const idea = typeof b.idea === 'string' ? b.idea.trim() : ''
  if (!idea || idea.length > IDEA_MAX) return 'invalid'
  const uses = Array.isArray(b.uses) ? USES.filter((u) => (b.uses as unknown[]).includes(u)) : []
  const lang = b.lang === 'en' || b.lang === 'es' ? b.lang : ''
  return { idea, uses, lang }
}
