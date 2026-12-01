import { parseFeedback } from './feedback'

// Minimal shapes of the Workers bindings used here (no @cloudflare/workers-types needed).
type D1 = { prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown> } } }
type Env = { DB: D1; ASSETS: { fetch(req: Request): Promise<Response> } }

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** Serves the built app, plus POST /api/feedback, which stores an answer to the ideas survey in D1. */
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    if (url.pathname !== '/api/feedback') return env.ASSETS.fetch(req)
    if (req.method !== 'POST') return json(405, { error: 'method' })
    // Only the app's own pages may post (the CSP's connect-src 'self' covers the app side).
    const origin = req.headers.get('origin')
    if (origin && origin !== url.origin) return json(403, { error: 'origin' })
    if (Number(req.headers.get('content-length') ?? 0) > 16_000) return json(413, { error: 'size' })

    let body: unknown
    try {
      body = await req.json()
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
