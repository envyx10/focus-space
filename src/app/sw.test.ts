import source from '../../public/sw.js?raw'
import { describe, expect, it, vi } from 'vitest'

/** Runs public/sw.js in a stand-in for the browser's worker, with `names` already in its cache storage, and room for more or not. */
function worker(names: string[] = [], full = false) {
  const on: Record<string, (e: unknown) => void> = {}
  const stored = new Map(names.map((name) => [name, new Map<string, Response>()]))
  const caches = {
    keys: async () => [...stored.keys()],
    delete: async (name: string) => stored.delete(name),
    open: async (name: string) => {
      const cache = stored.get(name) ?? new Map<string, Response>()
      stored.set(name, cache)
      return {
        put: async (req: Request, res: Response) => {
          if (full) throw new DOMException('no space', 'QuotaExceededError')
          cache.set(new URL(req.url).pathname, res)
        },
        delete: async (req: Request) => cache.delete(new URL(req.url).pathname),
        keys: async () => [...cache.keys()].map((path) => new Request(`https://focus.example${path}`)),
        match: async (req: Request) => cache.get(new URL(req.url).pathname),
      }
    },
    match: async (req: Request | string) => {
      const path = typeof req === 'string' ? req : new URL(req.url).pathname
      for (const cache of stored.values()) if (cache.has(path)) return cache.get(path)
    },
  }
  const fetch = vi.fn(async () => new Response('fresh'))
  const self = { addEventListener: (type: string, fn: (e: unknown) => void) => void (on[type] = fn), skipWaiting() {}, clients: { claim: async () => {} } }
  new Function('self', 'caches', 'fetch', 'location', source)(self, caches, fetch, { origin: 'https://focus.example' })
  return {
    stored,
    fetch,
    /** What the worker answers, or undefined when it leaves the request to the browser. */
    async get(path: string) {
      let answer: Promise<Response> | undefined
      on.fetch({ request: new Request(`https://focus.example${path}`), respondWith: (r: Promise<Response>) => void (answer = r) })
      const text = await (await answer)?.text()
      await new Promise((resolve) => setTimeout(resolve))
      return text
    },
    async activate() {
      let done: Promise<unknown> | undefined
      on.activate({ waitUntil: (p: Promise<unknown>) => void (done = p) })
      await done
    },
  }
}

describe('service worker', () => {
  it("never answers for the API nor keeps what it says: it is someone's session and tasks", async () => {
    const sw = worker()
    for (const path of ['/api/auth/get-session', '/api/account/tasks', '/api/account/prefs']) expect(await sw.get(path)).toBeUndefined()
    expect(sw.stored.size).toBe(0)
  })

  it("leaves the desktop app's installers to the browser: a copy of each would fill its storage", async () => {
    const sw = worker()
    for (const path of ['/descargar/focus-space-setup.exe', '/descargar/windows']) expect(await sw.get(path)).toBeUndefined()
    expect(sw.stored.size).toBe(0)
  })

  it('still opens the last-seen app offline', async () => {
    const sw = worker()
    expect(await sw.get('/')).toBe('fresh')
    sw.fetch.mockRejectedValue(new TypeError('offline'))
    expect(await sw.get('/')).toBeDefined()
  })

  it('offline, an address never seen gets the app and not the landing', async () => {
    const sw = worker(['focus-space-v2'])
    const cache = sw.stored.get('focus-space-v2')!
    sw.fetch.mockRejectedValue(new TypeError('offline'))
    cache.set('/', new Response('app from before'))
    expect(await sw.get('/login')).toBe('app from before')
    cache.set('/', new Response('landing'))
    cache.set('/app', new Response('app'))
    expect(await sw.get('/login')).toBe('app')
  })

  it("after an update, forgets the account's answers an earlier version kept but still opens offline", async () => {
    const sw = worker(['focus-space-v1'])
    const old = sw.stored.get('focus-space-v1')!
    old.set('/', new Response('app'))
    old.set('/api/account/tasks', new Response('private'))
    await sw.activate()
    expect([...sw.stored.keys()]).toEqual(['focus-space-v2'])
    expect([...sw.stored.get('focus-space-v2')!.keys()]).toEqual(['/'])
    sw.fetch.mockRejectedValue(new TypeError('offline'))
    expect(await sw.get('/')).toBe('app')
  })

  it('deletes them even with no space left to move the rest', async () => {
    const sw = worker(['focus-space-v1'], true)
    const old = sw.stored.get('focus-space-v1')!
    old.set('/sounds/rain.mp3', new Response('sound'))
    old.set('/api/account/tasks', new Response('private'))
    await sw.activate()
    expect([...sw.stored.keys()]).toEqual(['focus-space-v2'])
    expect(old.has('/api/account/tasks')).toBe(false)
  })
})
