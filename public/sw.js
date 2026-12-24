// Network first, cache as fallback: always fresh online, the last-seen app still opens offline.
// v2: v1 also kept the account's answers (session, tasks, settings), so only the rest moves on.
const CACHE = 'focus-space-v2'

// The app itself moves to the new cache: without it, it would not open offline until the next visit online. The
// account's answers go first, and the old cache goes whatever happens (no space left, say).
async function moveOn(name) {
  const [old, now] = await Promise.all([caches.open(name), caches.open(CACHE)])
  const all = await old.keys()
  const isApi = (req) => new URL(req.url).pathname.startsWith('/api/')
  await Promise.all(all.filter(isApi).map((req) => old.delete(req)))
  try {
    for (const req of all.filter((r) => !isApi(r))) {
      const res = await old.match(req)
      if (res && !(await now.match(req))) await now.put(req, res)
      await old.delete(req) // one at a time: never two copies of everything
    }
  } catch {
    // what is missing is stored again on the next visit online
  }
  await caches.delete(name)
}

// The app's shell, stored as the worker installs: on the first visit the page and its files load before the worker is
// in charge, so nothing of them passes through `fetch` below and the app would not open offline until the second visit.
// The build writes the list (precache-plugin.ts); the page goes under /app, where the offline fallback looks for it.
// Each file on its own: one that fails (a 404, the connection gone halfway) leaves the others stored, and the worker
// installs whatever happens. An answer that is an error or a redirect is not kept.
//
// Only a whole answer (a 200) is ever stored, here and below: `put` throws on a part of a file (a 206, what a player
// asks of a sound), and nothing else that passes for fine (a 204, say) is worth keeping.
async function storeShell() {
  const cache = await caches.open(CACHE)
  const list = await fetch(new URL('/precache.json', location.origin).href, { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : []))
    .catch(() => []) // no list (a deploy from before it, or no connection): the page at least
  const paths = ['/app', ...(Array.isArray(list) ? list : [])].filter((path) => typeof path === 'string')
  await Promise.allSettled(
    [...new Set(paths)].map(async (path) => {
      const url = new URL(path, location.origin)
      if (url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/descargar')) return
      const res = await fetch(url.href)
      if (res.status === 200 && !res.redirected) await cache.put(url.href, res)
    }),
  )
}

self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(storeShell().catch(() => {}))
})
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map(moveOn)))
      .then(() => self.clients.claim()),
  ),
)

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  // Only our own GETs: YouTube and fonts stay untouched. Never the API: a stored answer would show the last person's
  // tasks after they signed out, or pass for today's list when offline. Nor the desktop app's installers: a copy of each
  // would fill the browser's storage.
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/descargar')) return
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.status === 200) {
          const copy = res.clone()
          caches
            .open(CACHE)
            .then((c) => c.put(req, copy))
            .catch(() => {}) // no room: the answer is given all the same
        }
        return res
      })
      .catch(async () => {
        const hit = await caches.match(req)
        if (hit) return hit
        // Offline, an address never seen gets the app: at /app, or at / from before the landing was there. Only a page
        // being opened: a script, a stylesheet or a sound that is not stored fails as it would with no worker. Given the
        // page instead (a 200 of HTML), a part loaded on demand neither loaded nor failed, and waited forever.
        if (req.mode !== 'navigate') return Response.error()
        return (await caches.match('/app')) ?? (await caches.match('/')) ?? Response.error()
      }),
  )
})

// A phase ended (features/timer/alerts.ts, on Android): the notification brings the app back.
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(([open]) => (open ? open.focus() : self.clients.openWindow('/app'))))
})
