import { type Feedback, parseFeedback } from './feedback'
import { SECURITY_HEADERS } from './headers'

/** Largest survey answer accepted, in bytes (an idea is at most IDEA_MAX characters, well below this). */
export const BODY_MAX = 16_000

/** Where answers go (server/store.ts in production, a fake in the tests). */
export type Store = { save(fb: Feedback): void; ping(): void }

/** A built file by its URL path ("/assets/x.js"), or null when there is none. */
export type Files = (path: string) => Promise<Response | null>

export type Limiter = { take(key: string, now?: number): boolean }

/** At most `max` answers per IP and window, kept in memory only (nothing about the sender is stored). */
export function rateLimiter(max = 10, windowMs = 10 * 60_000): Limiter {
  const hits = new Map<string, { count: number; reset: number }>()
  return {
    take(key, now = Date.now()) {
      if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k)
      const hit = hits.get(key)
      if (!hit || hit.reset <= now) {
        hits.set(key, { count: 1, reset: now + windowMs })
        return true
      }
      return ++hit.count <= max
    },
  }
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/**
 * The origin the browser sees. Behind Coolify's Traefik the container gets plain http, so the scheme comes from
 * X-Forwarded-Proto (Traefik sets it and drops whatever the client sent); the host is the request's Host.
 */
function publicOrigin(req: Request, url: URL): string {
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || url.protocol.slice(0, -1)
  return `${proto}://${url.host}`
}

/** The body as text, or null past `max` bytes: counted as it streams in, so a body without a length can't grow. */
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

async function feedback(req: Request, url: URL, ip: string, store: Store, limiter: Limiter): Promise<Response> {
  if (req.method !== 'POST') return json(405, { error: 'method' })
  // Only the app's own pages may post: browsers always send Origin on a POST, so a missing one is not the app
  // (curl and scripts would otherwise skip the check and fill the table).
  if (req.headers.get('origin') !== publicOrigin(req, url)) return json(403, { error: 'origin' })
  if (Number(req.headers.get('content-length') ?? 0) > BODY_MAX) return json(413, { error: 'size' })
  if (!limiter.take(ip)) return json(429, { error: 'rate' })

  let body: unknown
  try {
    // Content-Length can be missing (chunked uploads): count what arrives and stop reading past the limit.
    const text = await readCapped(req, BODY_MAX)
    if (text === null) return json(413, { error: 'size' })
    body = JSON.parse(text)
  } catch {
    return json(400, { error: 'invalid' })
  }
  const fb = parseFeedback(body)
  // A bot gets the same answer as a person, so it has nothing to learn from.
  if (fb === 'spam') return json(200, { ok: true })
  if (fb === 'invalid') return json(400, { error: 'invalid' })
  try {
    store.save(fb)
  } catch (err) {
    console.error('feedback: could not save', err)
    return json(500, { error: 'store' })
  }
  return json(200, { ok: true })
}

/** Hashed bundles never change; everything else (index.html, sw.js, version.json…) is checked on every load. */
const cacheControl = (path: string) =>
  path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'

async function staticFile(req: Request, url: URL, files: Files): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } })
  }
  let path: string
  try {
    path = decodeURIComponent(url.pathname)
  } catch {
    path = '/'
  }
  if (path.endsWith('/')) path += 'index.html'
  const file = await files(path)
  if (file) {
    file.headers.set('cache-control', cacheControl(path))
    return file
  }
  // A missing bundle file (an old tab asking for a chunk the last deploy replaced) is a real 404: index.html in its
  // place would fail as a module with a confusing MIME-type error.
  if (path.startsWith('/assets/')) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-cache' } })
  // SPA: any other path gets the app, which routes on the client (like the Netlify /* -> /index.html rewrite).
  const index = await files('/index.html')
  if (!index) return new Response('Not found', { status: 404 })
  index.headers.set('cache-control', 'no-cache')
  return index
}

/**
 * The whole server: the built app from `files`, plus
 *   POST /api/feedback  stores an answer to the ideas survey;
 *   GET  /api/health    answers 200 while the database responds (the Docker healthcheck).
 * `ip` only feeds the in-memory rate limit.
 */
export function createApp({ store, files, limiter = rateLimiter() }: { store: Store; files: Files; limiter?: Limiter }) {
  async function route(req: Request, ip: string): Promise<Response> {
    const url = new URL(req.url)
    if (url.pathname === '/api/feedback') return feedback(req, url, ip, store, limiter)
    if (url.pathname === '/api/health') {
      try {
        store.ping()
        return json(200, { ok: true })
      } catch {
        return json(503, { ok: false })
      }
    }
    if (url.pathname.startsWith('/api/')) return json(404, { error: 'not-found' })
    return staticFile(req, url, files)
  }

  return async function handle(req: Request, ip = ''): Promise<Response> {
    const res = await route(req, ip)
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.headers.set(name, value)
    return res
  }
}
