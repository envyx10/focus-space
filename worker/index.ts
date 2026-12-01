import { parseFeedback } from './feedback'

// Minimal shapes of the Workers bindings used here (no @cloudflare/workers-types needed).
type D1 = { prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown> } } }
type RateLimit = { limit(o: { key: string }): Promise<{ success: boolean }> }
type Env = { DB: D1; ASSETS: { fetch(req: Request): Promise<Response> }; FEEDBACK_LIMIT: RateLimit }

const MAX_BODY = 16_000

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** The body as text, or null past `max` bytes: counted as it streams in, so a chunked body without a length can't grow. */
async function readCapped(req: Request, max: number): Promise<string | null> {
  if (!req.body) return ''
  const reader = req.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const all = new Uint8Array(size)
  let at = 0
  for (const c of chunks) {
    all.set(c, at)
    at += c.byteLength
  }
  return new TextDecoder().decode(all)
}

/** Serves the built app, plus POST /api/feedback, which stores an answer to the ideas survey in D1. */
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    if (url.pathname !== '/api/feedback') return env.ASSETS.fetch(req)
    if (req.method !== 'POST') return json(405, { error: 'method' })
    // Only the app's own pages may post: browsers always send Origin on a POST, so a missing one is not the app.
    if (req.headers.get('origin') !== url.origin) return json(403, { error: 'origin' })
    // A few answers a minute per address (wrangler.jsonc). The address is only the limiter's key, never stored.
    const { success } = await env.FEEDBACK_LIMIT.limit({ key: req.headers.get('cf-connecting-ip') ?? 'unknown' })
    if (!success) return json(429, { error: 'rate' })
    if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY) return json(413, { error: 'size' })

    const text = await readCapped(req, MAX_BODY)
    if (text === null) return json(413, { error: 'size' })
    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      return json(400, { error: 'invalid' })
    }
    const fb = parseFeedback(body)
    // A bot gets the same answer as a person, so it has nothing to learn from.
    if (fb === 'spam') return json(200, { ok: true })
    if (fb === 'invalid') return json(400, { error: 'invalid' })
    await env.DB.prepare('INSERT INTO feedback (idea, uses, lang) VALUES (?, ?, ?)')
      .bind(fb.idea, fb.uses.join(','), fb.lang)
      .run()
    return json(200, { ok: true })
  },
}
