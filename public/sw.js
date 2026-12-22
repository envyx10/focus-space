// Network first, cache as fallback: always fresh online, the last-seen app still opens offline.
// v2: v1 also kept the account's answers (session, tasks, settings), so it is deleted.
const CACHE = 'focus-space-v2'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  ),
)

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  // Only our own GETs: YouTube and fonts stay untouched. Never the API: a stored answer would show the last person's
  // tasks after they signed out, or pass for today's list when offline.
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put(req, copy))
        }
        return res
      })
      .catch(() => caches.match(req).then((hit) => hit ?? caches.match('/'))),
  )
})
