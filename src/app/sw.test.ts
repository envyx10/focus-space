import source from '../../public/sw.js?raw'
import { describe, expect, it, vi } from 'vitest'

/** Node's, where these tests run: it says when a promise failed with nobody listening, as the worker's did. */
declare const process: { on(event: 'unhandledRejection', fn: () => void): void; off(event: 'unhandledRejection', fn: () => void): void }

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
        put: async (req: Request | string, res: Response) => {
          if (full) throw new DOMException('no space', 'QuotaExceededError')
          if (res.status === 206) throw new TypeError("Failed to execute 'put' on 'Cache': Partial response (status code 206) is unsupported")
          cache.set(new URL(typeof req === 'string' ? req : req.url).pathname, res)
        },
        delete: async (req: Request) => cache.delete(new URL(req.url).pathname),
        keys: async () => [...cache.keys()].map((path) => new Request(`https://focus.example${path}`)),
        match: async (req: Request) => cache.get(new URL(req.url).pathname)?.clone(), // a new one each time, as a browser gives
      }
    },
    match: async (req: Request | string) => {
      const path = typeof req === 'string' ? req : new URL(req.url).pathname
      for (const cache of stored.values()) if (cache.has(path)) return cache.get(path)?.clone()
    },
  }
  const fetch = vi.fn(async (_req: Request | string): Promise<Response> => new Response('fresh'))
  const skipWaiting = vi.fn()
  const self = { addEventListener: (type: string, fn: (e: unknown) => void) => void (on[type] = fn), skipWaiting, clients: { claim: async () => {} } }
  new Function('self', 'caches', 'fetch', 'location', source)(self, caches, fetch, { origin: 'https://focus.example' })
  return {
    stored,
    fetch,
    skipWaiting,
    /** The server: what each path answers (a string is a 200 with that body); any other path is a 404. Until `offline`. */
    serve(site: Record<string, string | Response>) {
      fetch.mockImplementation(async (req) => {
        const answer = site[new URL(typeof req === 'string' ? req : req.url).pathname]
        return typeof answer === 'string' ? new Response(answer) : (answer?.clone() ?? new Response('not found', { status: 404 }))
      })
    },
    offline: () => fetch.mockRejectedValue(new TypeError('offline')),
    /** The paths in the worker's cache. */
    kept: () => [...(stored.get('focus-space-v2')?.keys() ?? [])].sort(),
    /** The worker installs: resolves once it is done, as the browser waits for it. */
    async install() {
      let done: Promise<unknown> | undefined
      on.install({ waitUntil: (p: Promise<unknown>) => void (done = p) })
      await done
    },
    /**
     * What the worker answers, or undefined when it leaves the request to the browser; 'network error' when it answers
     * that there is nothing. `open`: the request is a page being opened (an address typed, a link, a reload), not a file
     * a page asks for.
     */
    async get(path: string, { open = false } = {}) {
      let answer: Promise<Response> | undefined
      const request = new Request(`https://focus.example${path}`)
      if (open) Object.defineProperty(request, 'mode', { value: 'navigate' }) // a script cannot make one of these
      on.fetch({ request, respondWith: (r: Promise<Response>) => void (answer = r) })
      const res = await answer
      const text = res?.type === 'error' ? 'network error' : await res?.text()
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
    expect(await sw.get('/login', { open: true })).toBe('app from before')
    cache.set('/', new Response('landing'))
    cache.set('/app', new Response('app'))
    expect(await sw.get('/login', { open: true })).toBe('app')
  })

  it('offline, a file never seen fails: the page in its place would pass for a script, a stylesheet or a sound', async () => {
    const sw = worker(['focus-space-v2'])
    sw.stored.get('focus-space-v2')!.set('/app', new Response('app'))
    sw.offline()
    for (const path of ['/assets/RichEditor-abc.js', '/assets/BoardCanvas-abc.css', '/sounds/rain.mp3', '/version.json']) expect(await sw.get(path)).toBe('network error')
    // and with nothing stored at all, a page being opened fails too
    const empty = worker()
    empty.offline()
    expect(await empty.get('/app', { open: true })).toBe('network error')
    expect(await empty.get('/assets/index.js')).toBe('network error')
  })

  it('keeps whole answers only: a part of a sound (206), which cannot be stored, passes untouched', async () => {
    const sw = worker()
    const failed = vi.fn()
    process.on('unhandledRejection', failed)
    sw.serve({ '/sounds/chime.mp3': new Response('a part', { status: 206 }), '/sounds/rain.mp3': 'all of it', '/empty': new Response(null, { status: 204 }) })
    expect(await sw.get('/sounds/chime.mp3')).toBe('a part')
    expect(await sw.get('/sounds/rain.mp3')).toBe('all of it')
    expect(await sw.get('/empty')).toBe('')
    await new Promise((resolve) => setTimeout(resolve))
    process.off('unhandledRejection', failed)
    expect(failed).not.toHaveBeenCalled()
    expect(sw.kept()).toEqual(['/sounds/rain.mp3'])
  })

  it('answers even when there is no room to keep the answer', async () => {
    const sw = worker([], true)
    const failed = vi.fn()
    process.on('unhandledRejection', failed)
    expect(await sw.get('/assets/index.js')).toBe('fresh')
    await new Promise((resolve) => setTimeout(resolve))
    process.off('unhandledRejection', failed)
    expect(failed).not.toHaveBeenCalled()
  })

  describe('on install', () => {
    const site = {
      '/precache.json': JSON.stringify(['/assets/index.js', '/assets/index.css', '/assets/MobileApp.js', '/favicon.svg']),
      '/app': 'the app',
      '/assets/index.js': 'script',
      '/assets/index.css': 'styles',
      '/assets/MobileApp.js': 'phone shell',
      '/favicon.svg': 'icon',
    }

    it('stores the shell the build lists, and takes over without waiting', async () => {
      const sw = worker()
      sw.serve(site)
      await sw.install()
      expect(sw.skipWaiting).toHaveBeenCalled()
      expect(sw.kept()).toEqual(['/app', '/assets/MobileApp.js', '/assets/index.css', '/assets/index.js', '/favicon.svg'])
    })

    it('so the app opens offline after a single visit, phone shell included', async () => {
      const sw = worker()
      sw.serve(site)
      await sw.install()
      sw.offline()
      expect(await sw.get('/app')).toBe('the app')
      expect(await sw.get('/assets/index.js')).toBe('script')
      expect(await sw.get('/assets/MobileApp.js')).toBe('phone shell')
      // an address never seen (a shared mix, a shortcut to a tab) gets the app too
      expect(await sw.get('/app?tab=tasks', { open: true })).toBe('the app')
      expect(await sw.get('/login', { open: true })).toBe('the app')
      // what was left out of the shell (the whiteboard, the editor) fails, and the app says so
      expect(await sw.get('/assets/BoardCanvas.js')).toBe('network error')
    })

    it('does not keep a part of a file, if the server answered with one', async () => {
      const sw = worker()
      sw.serve({ ...site, '/favicon.svg': new Response('a part', { status: 206 }) })
      await sw.install()
      expect(sw.kept()).toEqual(['/app', '/assets/MobileApp.js', '/assets/index.css', '/assets/index.js'])
    })

    it('a file that fails does not stop the rest: a 404, an error, a redirect or a dropped connection', async () => {
      const sw = worker()
      const redirected = new Response('landing')
      Object.defineProperty(redirected, 'redirected', { value: true })
      Object.defineProperty(redirected, 'clone', { value: () => redirected })
      sw.serve({ ...site, '/assets/index.css': new Response('gone', { status: 404 }), '/favicon.svg': new Response('down', { status: 503 }), '/assets/index.js': redirected })
      const serve = sw.fetch.getMockImplementation()!
      sw.fetch.mockImplementation(async (req) => {
        if (String(req).endsWith('/assets/MobileApp.js')) throw new TypeError('connection lost')
        return serve(req)
      })
      await sw.install()
      expect(sw.kept()).toEqual(['/app'])
      sw.offline()
      expect(await sw.get('/app')).toBe('the app')
    })

    it('without the list (a deploy from before it) the page is stored all the same', async () => {
      const sw = worker()
      // a static host answers an unknown path with the app's page, not with a 404
      sw.serve({ '/app': 'the app', '/precache.json': '<!doctype html>' })
      await sw.install()
      expect(sw.kept()).toEqual(['/app'])
    })

    it('installs with no connection or no room, storing nothing', async () => {
      const offline = worker()
      offline.offline()
      await offline.install()
      expect(offline.kept()).toEqual([])
      const full = worker([], true)
      full.serve(site)
      await full.install()
      expect(full.kept()).toEqual([])
    })

    it("never stores the API nor the installers, even if the list named them, nor another site's files", async () => {
      const sw = worker()
      sw.serve({ ...site, '/precache.json': JSON.stringify(['/api/account/tasks', '/descargar/setup.exe', 'https://elsewhere.example/x.js', 7]), '/api/account/tasks': 'private', '/descargar/setup.exe': 'big' })
      await sw.install()
      expect(sw.kept()).toEqual(['/app'])
      expect(sw.fetch.mock.calls.map(([req]) => String(req))).toEqual(['https://focus.example/precache.json', 'https://focus.example/app'])
    })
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
