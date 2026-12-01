import { describe, expect, it, vi } from 'vitest'
import worker from './index'

const ORIGIN = 'https://focus.example'

function env({ allowed = true } = {}) {
  const run = vi.fn(async () => ({}))
  const bind = vi.fn(() => ({ run }))
  return {
    DB: { prepare: vi.fn(() => ({ bind })) },
    ASSETS: { fetch: vi.fn(async () => new Response('app')) },
    FEEDBACK_LIMIT: { limit: vi.fn(async () => ({ success: allowed })) },
    bind,
  }
}

const post = (body: BodyInit, headers: Record<string, string> = { origin: ORIGIN }) =>
  new Request(`${ORIGIN}/api/feedback`, { method: 'POST', body, headers })

describe('worker /api/feedback', () => {
  it('stores a valid answer from the app', async () => {
    const e = env()
    const res = await worker.fetch(post(JSON.stringify({ idea: 'más radios', uses: ['radio'], lang: 'es' })), e)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(e.bind).toHaveBeenCalledWith('más radios', 'radio', 'es')
  })

  it('refuses a post without the app as Origin, missing or foreign', async () => {
    const e = env()
    const body = JSON.stringify({ idea: 'x' })
    expect((await worker.fetch(post(body, {}), e)).status).toBe(403)
    expect((await worker.fetch(post(body, { origin: 'https://evil.example' }), e)).status).toBe(403)
    expect(e.bind).not.toHaveBeenCalled()
  })

  it('answers 429 past the rate limit', async () => {
    const e = env({ allowed: false })
    expect((await worker.fetch(post(JSON.stringify({ idea: 'x' })), e)).status).toBe(429)
    expect(e.bind).not.toHaveBeenCalled()
  })

  it('stops reading a body past 16 kB even with no Content-Length (a stream)', async () => {
    const e = env()
    const big = new TextEncoder().encode(JSON.stringify({ idea: 'x'.repeat(20_000) }))
    const stream = new ReadableStream({
      start(c) {
        c.enqueue(big)
        c.close()
      },
    })
    const req = new Request(`${ORIGIN}/api/feedback`, { method: 'POST', body: stream, headers: { origin: ORIGIN }, duplex: 'half' } as RequestInit)
    expect(req.headers.get('content-length')).toBeNull()
    expect((await worker.fetch(req, e)).status).toBe(413)
    expect(e.bind).not.toHaveBeenCalled()
  })

  it('hands every other path to the static assets', async () => {
    const e = env()
    await worker.fetch(new Request(`${ORIGIN}/`), e)
    expect(e.ASSETS.fetch).toHaveBeenCalled()
  })
})
