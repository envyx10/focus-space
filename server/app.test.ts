import { beforeEach, describe, expect, it } from 'vitest'
import { BODY_MAX, createApp, type Files, rateLimiter, SURVEY_META } from './app'
import type { Feedback } from './feedback'

const ORIGIN = 'https://focus.example'
let saved: Feedback[]
let app: ReturnType<typeof createApp>

const built: Record<string, string> = {
  '/index.html': '<!doctype html>app',
  '/privacy.html': '<!doctype html>privacy',
  '/assets/app-1a2b.js': 'js',
  '/sw.js': 'sw',
  '/conoce/index.html': '<!doctype html>landing',
  '/conoce/assets/index-3c4d.js': 'landing js',
}
const files: Files = async (path) => (path in built ? new Response(built[path]) : null)

beforeEach(() => {
  saved = []
  app = createApp({ store: { save: (fb) => void saved.push(fb), ping() {} }, files, survey: true })
})

const post = (body: unknown, headers: Record<string, string> = {}) =>
  app(
    new Request('http://focus.example/api/feedback', {
      method: 'POST',
      // Behind Traefik: plain http inside the container, https for the browser.
      headers: { 'content-type': 'application/json', origin: ORIGIN, 'x-forwarded-proto': 'https', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    '1.2.3.4',
  )

describe('POST /api/feedback', () => {
  it('stores a valid answer', async () => {
    const res = await post({ idea: ' más radios ', uses: ['radio'], lang: 'es', website: '' })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(saved).toEqual([{ idea: 'más radios', uses: ['radio'], lang: 'es' }])
  })

  it('rejects another origin', async () => {
    const res = await post({ idea: 'x' }, { origin: 'https://evil.example' })
    expect(res.status).toBe(403)
    expect(saved).toEqual([])
  })

  it('refuses a request without Origin: browsers always send it, so it is not the app (curl, scripts)', async () => {
    const res = await post({ idea: 'x' }, { origin: '' })
    expect(res.status).toBe(403)
    expect(saved).toEqual([])
  })

  it('answers 400 to an empty idea or broken JSON', async () => {
    expect((await post({ idea: '   ' })).status).toBe(400)
    expect((await post('{nope')).status).toBe(400)
    expect(saved).toEqual([])
  })

  it('answers OK to the honeypot without storing it', async () => {
    const res = await post({ idea: 'buy now', website: 'http://spam.example' })
    expect(res.status).toBe(200)
    expect(saved).toEqual([])
  })

  it('refuses bodies over the limit, by header or by size', async () => {
    expect((await post({ idea: 'x' }, { 'content-length': String(BODY_MAX + 1) })).status).toBe(413)
    expect((await post({ idea: 'x', pad: 'y'.repeat(BODY_MAX) })).status).toBe(413)
  })

  it('stops reading a body past the limit even with no Content-Length (a stream)', async () => {
    const big = new TextEncoder().encode(JSON.stringify({ idea: 'x'.repeat(BODY_MAX + 1) }))
    const stream = new ReadableStream({
      start(c) {
        c.enqueue(big)
        c.close()
      },
    })
    const req = new Request('http://focus.example/api/feedback', {
      method: 'POST',
      headers: { origin: ORIGIN, 'x-forwarded-proto': 'https' },
      body: stream,
      duplex: 'half',
    } as RequestInit)
    expect(req.headers.get('content-length')).toBeNull()
    expect((await app(req, '1.2.3.4')).status).toBe(413)
    expect(saved).toEqual([])
  })

  it('only takes POST', async () => {
    const res = await app(new Request('http://focus.example/api/feedback'))
    expect(res.status).toBe(405)
  })

  it('rate-limits one IP', async () => {
    app = createApp({ survey: true, store: { save() {}, ping() {} }, files, limiter: rateLimiter(2) })
    expect((await post({ idea: 'a' })).status).toBe(200)
    expect((await post({ idea: 'b' })).status).toBe(200)
    expect((await post({ idea: 'c' })).status).toBe(429)
  })
})

describe('the survey switch', () => {
  const page: Files = async (path) =>
    path === '/index.html' ? new Response('<head></head>app', { headers: { etag: 'W/"v1"' } }) : path in built ? new Response(built[path]) : null
  const serve = (survey?: boolean) => createApp({ store: { save: (fb) => void saved.push(fb), ping() {} }, files: page, survey })

  it('is off unless asked for: no tag in the page, and answers are refused', async () => {
    app = serve()
    expect(await (await app(new Request('http://focus.example/'))).text()).toBe('<head></head>app')
    expect((await post({ idea: 'x' })).status).toBe(404)
    expect(saved).toEqual([])
  })

  it('on, tags the page on every route, and only the page', async () => {
    app = serve(true)
    for (const path of ['/', '/index.html', '/tasks/42']) {
      const res = await app(new Request(`http://focus.example${path}`))
      expect(await res.text()).toBe(`<head>${SURVEY_META}</head>app`)
      expect(res.headers.get('content-type')).toContain('text/html')
    }
    expect(await (await app(new Request('http://focus.example/privacy'))).text()).toBe('<!doctype html>privacy')
  })

  it('changes the ETag of the page, so a browser that has the other version gets this one', async () => {
    app = serve(true)
    const ask = (etag: string) => app(new Request('http://focus.example/', { headers: { 'if-none-match': etag } }))
    expect((await ask('W/"v1"')).status).toBe(200)
    expect((await ask('W/"v1-survey"')).status).toBe(304)
  })
})

describe('rateLimiter', () => {
  it('opens a new window when the old one ends', () => {
    const limit = rateLimiter(1, 1000)
    expect(limit.take('ip', 0)).toBe(true)
    expect(limit.take('ip', 500)).toBe(false)
    expect(limit.take('other', 500)).toBe(true)
    expect(limit.take('ip', 1000)).toBe(true)
  })
})

describe('static files', () => {
  const get = (path: string, method = 'GET') => app(new Request(`http://focus.example${path}`, { method }))

  it('serves built files, hashed assets cached for good', async () => {
    const res = await get('/assets/app-1a2b.js')
    expect(await res.text()).toBe('js')
    expect(res.headers.get('cache-control')).toContain('immutable')
    expect((await get('/sw.js')).headers.get('cache-control')).toBe('no-cache')
  })

  describe('with ETags', () => {
    const version: Record<string, string> = {}
    const tagged: Files = async (path) =>
      path in version ? new Response(`body ${version[path]}`, { headers: { etag: `W/"${version[path]}"` } }) : null
    const ask = (path: string, known?: string) =>
      createApp({ store: { save() {}, ping() {} }, files: tagged })(
        new Request(`http://focus.example${path}`, { headers: known ? { 'if-none-match': known } : {} }),
      )

    beforeEach(() => {
      for (const path of ['/index.html', '/privacy.html', '/sw.js', '/version.json', '/sounds/rain.mp3']) version[path] = 'v1'
    })

    it('answers an empty 304 when the browser already has the file', async () => {
      const first = await ask('/sounds/rain.mp3')
      expect(first.status).toBe(200)
      expect(first.headers.get('cache-control')).toBe('no-cache')

      const again = await ask('/sounds/rain.mp3', first.headers.get('etag')!)
      expect(again.status).toBe(304)
      expect(await again.text()).toBe('')
      expect(again.headers.get('etag')).toBe('W/"v1"')
      expect(again.headers.get('cache-control')).toBe('no-cache')
      expect(again.headers.get('x-content-type-options')).toBe('nosniff')
    })

    it('sends the new file when it was replaced under the same name', async () => {
      version['/sounds/rain.mp3'] = 'v2'
      const res = await ask('/sounds/rain.mp3', 'W/"v1"')
      expect(res.status).toBe(200)
      expect(await res.text()).toBe('body v2')
    })

    it('understands a strong tag, a list and *', async () => {
      for (const known of ['"v1"', '"v0", W/"v1"', '*']) expect((await ask('/sounds/rain.mp3', known)).status).toBe(304)
    })

    it('keeps the pages, sw.js and version.json checked on every load', async () => {
      for (const path of ['/', '/tasks/42', '/privacy', '/sw.js', '/version.json']) {
        expect((await ask(path)).headers.get('cache-control')).toBe('no-cache')
        const same = await ask(path, 'W/"v1"')
        expect(same.status).toBe(304)
        expect(same.headers.get('cache-control')).toBe('no-cache')
        expect((await ask(path, 'W/"v0"')).status).toBe(200)
      }
    })
  })

  it('answers 404 to a missing bundle file instead of the app (an old tab after a deploy)', async () => {
    const res = await get('/assets/Scene3D-gone.js')
    expect(res.status).toBe(404)
    expect(await res.text()).not.toContain('<')
  })

  it('falls back to index.html for any other path', async () => {
    for (const path of ['/', '/tasks/42', '/%E0%A4%A']) {
      const res = await get(path)
      expect(res.status).toBe(200)
      expect(await res.text()).toBe('<!doctype html>app')
    }
  })

  it('serves a static page at its clean URL (/privacy -> privacy.html)', async () => {
    const res = await get('/privacy')
    expect(await res.text()).toBe('<!doctype html>privacy')
    expect(res.headers.get('cache-control')).toBe('no-cache')
    expect(await (await get('/privacy.html')).text()).toBe('<!doctype html>privacy')
    expect(await (await get('/nope.js')).text()).toBe('<!doctype html>app')
  })

  it('serves the landing at /conoce, with or without the slash, and its files for good', async () => {
    for (const path of ['/conoce', '/conoce/']) {
      const res = await get(path)
      expect(await res.text()).toBe('<!doctype html>landing')
      expect(res.headers.get('cache-control')).toBe('no-cache')
    }
    expect((await get('/conoce/assets/index-3c4d.js')).headers.get('cache-control')).toContain('immutable')
    expect((await get('/conoce/assets/index-gone.js')).status).toBe(404)
  })

  it('has the app at /, and at /app too', async () => {
    for (const path of ['/', '/app', '/app?tab=tasks', '/app/']) expect(await (await get(path)).text(), path).toContain('app')
  })

  it('with the landing as the home page, / is the landing and the app is at /app', async () => {
    app = createApp({ store: { save() {}, ping() {} }, files, landingHome: true })
    for (const path of ['/', '/?utm_source=x']) {
      const res = await get(path)
      expect(await res.text(), path).toBe('<!doctype html>landing')
      expect(res.headers.get('cache-control')).toBe('no-cache')
    }
    for (const path of ['/app', '/app/', '/login', '/tasks/42']) expect(await (await get(path)).text(), path).toBe('<!doctype html>app')
    expect(await (await get('/privacy')).text()).toBe('<!doctype html>privacy')
    expect((await get('/', 'DELETE')).status).toBe(405)
  })

  it('with the landing as the home page, that is its only address: /conoce goes there, and its files stay', async () => {
    app = createApp({ store: { save() {}, ping() {} }, files, landingHome: true })
    for (const [path, to] of [['/conoce', '/'], ['/conoce/', '/'], ['/conoce?utm=x', '/?utm=x']]) {
      const res = await get(path!)
      expect([res.status, res.headers.get('location')], path).toEqual([301, to])
    }
    expect(await (await get('/conoce/assets/index-3c4d.js')).text()).toBe('landing js')
  })

  it('with the landing as the home page, the links to the app that were shared before still open it', async () => {
    app = createApp({ store: { save() {}, ping() {} }, files, landingHome: true })
    for (const query of ['?mix=rain.ventana:45&name=Rainy%20night', '?tab=tasks', '?survey', '?account=error&error=x']) {
      const res = await get(`/${query}`)
      expect([res.status, res.headers.get('location')]).toEqual([302, `/app${query}`])
    }
  })

  it('without a landing built, the home page is the app', async () => {
    app = createApp({ store: { save() {}, ping() {} }, files: async (path) => (path === '/index.html' ? new Response('app') : null), landingHome: true })
    expect(await (await get('/')).text()).toBe('app')
  })

  it('sends the security headers on pages and API answers', async () => {
    for (const res of [await get('/'), await post({ idea: 'x' })]) {
      expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
      expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    }
  })

  it('answers the health check and unknown API paths', async () => {
    expect((await get('/api/health')).status).toBe(200)
    expect((await get('/api/nope')).status).toBe(404)
    expect((await get('/', 'DELETE')).status).toBe(405)
  })

  it('reports an unhealthy database', async () => {
    const down = createApp({
      store: {
        save() {},
        ping() {
          throw new Error('disk')
        },
      },
      files,
    })
    expect((await down(new Request('http://focus.example/api/health'))).status).toBe(503)
  })
})
