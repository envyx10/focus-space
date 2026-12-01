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

/**
 * A stored answer, safe to print in a terminal (server/list.ts): control characters, which could carry ANSI/OSC
 * escapes that clear the screen, fake lines or set the clipboard, become U+FFFD. Line breaks stay.
 */
// oxlint-disable-next-line no-control-regex -- matching control characters is the point
export const printable = (s: string): string => s.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, '�')
