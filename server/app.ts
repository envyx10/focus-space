import { download, type Downloads, DOWNLOADS_META, listDownloads, WINDOWS_PAGE } from './downloads'
import { type Feedback, parseFeedback } from './feedback'
import { SECURITY_HEADERS } from './headers'
import type { Media } from './media'
import { inUse, isBoard, isImage, MEDIA_MAX, type Kind } from './mediaRules'
import type { UserData } from './userData'

/** Largest survey answer accepted, in bytes (an idea is at most IDEA_MAX characters, well below this). */
export const BODY_MAX = 16_000

/** Where answers go (server/store.ts in production, a fake in the tests). */
export type Store = { save(fb: Feedback): void; ping(): void }

/** A built file by its URL path ("/assets/x.js"), with its ETag if it has one, or null when there is none. */
export type Files = (path: string) => Promise<Response | null>

export type Provider = 'github' | 'google'

/** Sign-in (better-auth) and what each account keeps; absent when the server runs without accounts. */
export type Accounts = {
  /** The public origin (BETTER_AUTH_URL): sign-in only works on it, since cookies and OAuth callbacks point there. */
  origin: string
  /** The OAuth providers whose keys are set. */
  providers: Provider[]
  /** better-auth's own endpoints, under /api/auth/. */
  handler(req: Request): Promise<Response>
  /** The signed-in user of a request, from its session cookie. */
  userId(req: Request): Promise<string | null>
  data: UserData
  /** Its images and whiteboards. */
  media: Media
  /** Who the account is, for the copy of their data. */
  profile(userId: string): { email: string; name: string; createdAt: string } | null
  /** Deletes the account and everything in it. */
  delete(userId: string): void
}

/** Largest task accepted: a description is capped at 20,000 characters in the app, plus room for the rest. */
export const TASK_MAX = 128_000
/** Largest sign-in or sign-up request accepted: an address, a password and the pages to come back to. */
export const AUTH_MAX = 4_000
/** Largest preferences object accepted (eight saved mixes included). */
export const PREFS_MAX = 32_000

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

/** The body, or null past `max` bytes: counted as it streams in, so a body without a length can't grow. */
async function readBytes(req: Request, max: number): Promise<Uint8Array | null> {
  if (!req.body) return new Uint8Array()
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
  return all
}

/** The same, as text. */
async function readCapped(req: Request, max: number): Promise<string | null> {
  const bytes = await readBytes(req, max)
  return bytes && new TextDecoder().decode(bytes)
}

const sameOrigin = (req: Request, url: URL) => req.headers.get('origin') === publicOrigin(req, url)

/** JSON body of at most `max` bytes, or the response that refuses it. */
async function readJson(req: Request, max: number): Promise<{ body: unknown } | Response> {
  if (Number(req.headers.get('content-length') ?? 0) > max) return json(413, { error: 'size' })
  try {
    const text = await readCapped(req, max)
    if (text === null) return json(413, { error: 'size' })
    return { body: JSON.parse(text) }
  } catch {
    return json(400, { error: 'invalid' })
  }
}

/** The request with its body checked: better-auth sets no limit, and keeps part of what it gets before anyone signs in. */
async function authRequest(req: Request): Promise<Request | Response> {
  if (!req.body) return req
  if (Number(req.headers.get('content-length') ?? 0) > AUTH_MAX) return json(413, { error: 'size' })
  const body = await readCapped(req, AUTH_MAX)
  return body === null ? json(413, { error: 'size' }) : new Request(req.url, { method: req.method, headers: req.headers, body })
}

/** Requests an account may make per minute. Writes come one per task: signing in or importing sends hundreds at once. */
export const READS_PER_MINUTE = 120
export const WRITES_PER_MINUTE = 6_000
/** Images and boards apart: up to MEDIA_MAX each way, but a page of notes may ask for dozens of images at once. */
export const MEDIA_READS_PER_MINUTE = 240
export const MEDIA_WRITES_PER_MINUTE = 120
type AccountLimits = { reads: Limiter; writes: Limiter; mediaReads?: Limiter; mediaWrites?: Limiter }

/** Uploads being received at once, whose bodies are held in memory: a few per account, and not too many in all. */
const UPLOADS_PER_ACCOUNT = 4
const UPLOADS = 24
const uploading = new Map<string, number>()

const IMAGE_ID = /^[0-9a-f-]{36}$/

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The fields every version of the app writes; anything else in the task is kept as it came. */
const isTask = (v: unknown, id: string): boolean =>
  isObject(v) &&
  v.id === id &&
  typeof v.text === 'string' &&
  typeof v.done === 'boolean' &&
  typeof v.active === 'boolean' &&
  typeof v.createdAt === 'string'

/**
 * The copy of someone's data with their images (as base64) and boards at the end, written one by one: together they may
 * be tens of megabytes, too much to build at once while others wait.
 */
function exportStream(head: string, userId: string, media: Media): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  const items = media.list(userId)
  let next = 0
  return new ReadableStream({
    start: (out) => out.enqueue(encoder.encode(`${head.slice(0, head.lastIndexOf('}')).trimEnd()},\n  "media": [`)),
    async pull(out) {
      await Bun.sleep(0) // lets the others in between two of them
      const it = items[next++]
      if (!it) {
        out.enqueue(encoder.encode('\n  ]\n}\n'))
        return out.close()
      }
      const row = media.get(userId, it.kind, it.id)
      if (!row) return out.enqueue(new Uint8Array())
      const content = it.kind === 'board' ? new TextDecoder().decode(row.data) : JSON.stringify(Buffer.from(row.data).toString('base64'))
      out.enqueue(encoder.encode(`${next > 1 ? ',' : ''}\n    { "kind": "${it.kind}", "id": ${JSON.stringify(it.id)}, "data": ${content} }`))
    },
  })
}

/** One image or board of the account's. */
async function mediaItem(req: Request, url: URL, accounts: Accounts, userId: string, kind: Kind, rawId: string): Promise<Response> {
  let id: string
  try {
    id = decodeURIComponent(rawId)
  } catch {
    return json(400, { error: 'invalid' })
  }
  if (id.length > 100 || (kind === 'image' && !IMAGE_ID.test(id))) return json(400, { error: 'invalid' })
  const { media } = accounts

  if (req.method === 'GET') {
    const row = media.get(userId, kind, id)
    if (!row) return json(404, { error: 'not-found' })
    const headers = {
      'x-rev': String(row.rev),
      // Never as something a browser would open: it may have been put there by someone who had the account before.
      'content-type': 'application/octet-stream',
      'content-disposition': 'attachment',
    }
    if (url.searchParams.get('have') === String(row.rev)) return new Response(null, { status: 204, headers: { 'x-rev': headers['x-rev'] } })
    return new Response(row.data as Uint8Array<ArrayBuffer>, { headers })
  }

  if (req.method !== 'PUT') return json(405, { error: 'method' })
  const base = req.headers.get('x-rev') ?? '0'
  if (!/^\d{1,9}$/.test(base)) return json(400, { error: 'invalid' })
  if (Number(req.headers.get('content-length') ?? 0) > MEDIA_MAX) return json(413, { error: 'size' })
  const mine = uploading.get(userId) ?? 0
  if (mine >= UPLOADS_PER_ACCOUNT || [...uploading.values()].reduce((a, b) => a + b, 0) >= UPLOADS) return json(429, { error: 'busy' })
  uploading.set(userId, mine + 1)
  let bytes: Uint8Array | null
  try {
    bytes = await readBytes(req, MEDIA_MAX)
  } catch {
    return json(400, { error: 'invalid' })
  } finally {
    const left = (uploading.get(userId) ?? 1) - 1
    if (left) uploading.set(userId, left)
    else uploading.delete(userId)
  }
  if (bytes === null) return json(413, { error: 'size' })
  if (!(kind === 'image' ? isImage(bytes) : isBoard(bytes))) return json(400, { error: 'invalid' })
  // The body may have taken its time: the session must still be theirs. Nothing waits between here and the save.
  if ((await accounts.userId(req)) !== userId) return json(401, { error: 'signed-out' })
  const saved = media.save(userId, kind, id, bytes, Number(base), Date.parse(accounts.profile(userId)?.createdAt ?? ''))
  if (typeof saved === 'string') return json(507, { error: saved })
  return 'conflict' in saved ? json(409, { error: 'rev', rev: saved.conflict }) : json(200, { rev: saved.rev })
}

/**
 * The signed-in user's data. Every query is scoped to the user of the session cookie, never to an id sent by the page.
 *   GET    /api/account/tasks       the account's tasks
 *   PUT    /api/account/tasks/:id   creates or replaces one task
 *   PATCH  /api/account/tasks/:id   changes some fields of one it holds (404 when it doesn't: deleted on another device)
 *   DELETE /api/account/tasks/:id   deletes one
 * X-Account, when sent, is the account the page believes it is on: another one signed in since gets a 409, not its data mixed.
 *   GET    /api/account/prefs       the account's preferences (null before the first save)
 *   PUT    /api/account/prefs       replaces them
 *   GET    /api/account/media               its images and boards: { kind, id, rev }
 *   GET    /api/account/media/:kind/:id     one, with its version in X-Rev (204 when `?have=` says the sender has it)
 *   PUT    /api/account/media/:kind/:id     stores one; X-Rev is the version it comes from (409 if another came since)
 *   GET    /api/account/export      a copy of everything the account keeps, as a file
 *   DELETE /api/account/me          { email }: deletes the account; its own address confirms it
 *   GET    /api/account/claim       whether the owner still has to choose about a claimed account's data
 *   POST   /api/account/claim       { discard: boolean }: that choice (discard deletes what the account held when claimed)
 */
async function accountData(req: Request, url: URL, accounts: Accounts, limits: AccountLimits): Promise<Response> {
  const writes = req.method !== 'GET' && req.method !== 'HEAD'
  // Cookies go along with requests from any site: only the app's own pages may change data.
  if (writes && !sameOrigin(req, url)) return json(403, { error: 'origin' })
  const userId = await accounts.userId(req)
  if (!userId) return json(401, { error: 'signed-out' })
  const path = url.pathname.slice('/api/account/'.length)
  const own = path.startsWith('media/') ? (writes ? limits.mediaWrites : limits.mediaReads) : undefined
  if (!(own ?? (writes ? limits.writes : limits.reads)).take(userId)) return json(429, { error: 'rate' })
  const believed = req.headers.get('x-account')
  if (believed && believed !== userId) return json(409, { error: 'account' })
  const { data } = accounts
  // A body can be held open for as long as the sender likes: the session must still be theirs once it is all here.
  const readOwn = async (max: number) => {
    const read = await readJson(req, max)
    return (await accounts.userId(req)) === userId ? read : json(401, { error: 'signed-out' })
  }

  if (path === 'prefs') {
    if (req.method === 'GET') return json(200, { prefs: data.prefs(userId) })
    if (req.method !== 'PUT') return json(405, { error: 'method' })
    const read = await readOwn(PREFS_MAX)
    if (read instanceof Response) return read
    if (!isObject(read.body)) return json(400, { error: 'invalid' })
    if (!data.savePrefs(userId, read.body)) return json(507, { error: 'full' })
    return json(200, { ok: true })
  }

  if (path === 'claim') {
    if (req.method === 'GET') return json(200, { pending: data.claimPending(userId) })
    if (req.method !== 'POST') return json(405, { error: 'method' })
    const read = await readOwn(1000)
    if (read instanceof Response) return read
    if (!isObject(read.body) || typeof read.body.discard !== 'boolean') return json(400, { error: 'invalid' })
    data.resolveClaim(userId, read.body.discard)
    // Images and boards came with the tasks: discarding those discards theirs, now and not a week later.
    if (read.body.discard) accounts.media.sweep(userId, inUse(data, userId), 0)
    return json(200, { ok: true })
  }

  if (path === 'export') {
    if (req.method !== 'GET') return json(405, { error: 'method' })
    const copy = { app: 'focus-space', account: accounts.profile(userId), prefs: data.prefs(userId), tasks: data.tasks(userId) }
    return new Response(exportStream(JSON.stringify(copy, null, 2), userId, accounts.media), {
      headers: { 'content-type': 'application/json', 'content-disposition': 'attachment; filename="focus-space.json"' },
    })
  }

  if (path === 'me') {
    if (req.method !== 'DELETE') return json(405, { error: 'method' })
    const read = await readOwn(1000)
    if (read instanceof Response) return read
    const typed = isObject(read.body) && typeof read.body.email === 'string' ? read.body.email.trim().toLowerCase() : ''
    if (typed !== accounts.profile(userId)?.email.toLowerCase()) return json(400, { error: 'confirm' })
    accounts.delete(userId)
    return json(200, { ok: true })
  }

  if (path === 'media') {
    if (req.method !== 'GET') return json(405, { error: 'method' })
    return json(200, { media: accounts.media.list(userId) })
  }

  const item = /^media\/(image|board)\/([^/]+)$/.exec(path)
  if (item) return mediaItem(req, url, accounts, userId, item[1] as Kind, item[2]!)

  if (path === 'tasks') {
    if (req.method !== 'GET') return json(405, { error: 'method' })
    return new Response(`{"tasks":${data.tasksJson(userId)}}`, { headers: { 'content-type': 'application/json' } })
  }

  if (path.startsWith('tasks/')) {
    let id: string
    try {
      id = decodeURIComponent(path.slice('tasks/'.length))
    } catch {
      return json(400, { error: 'invalid' })
    }
    if (!id || id.length > 100) return json(400, { error: 'invalid' })
    if (req.method === 'DELETE') {
      data.removeTask(userId, id)
      return json(200, { ok: true })
    }
    if (req.method !== 'PUT' && req.method !== 'PATCH') return json(405, { error: 'method' })
    const read = await readOwn(TASK_MAX)
    if (read instanceof Response) return read
    let task = read.body
    if (req.method === 'PATCH') {
      const held = data.task(userId, id)
      if (!isObject(held)) return json(404, { error: 'no-task' })
      if (!isObject(task)) return json(400, { error: 'invalid' })
      task = { ...held, ...task, id }
    }
    if (!isTask(task, id)) return json(400, { error: 'invalid' })
    if (JSON.stringify(task).length > TASK_MAX) return json(413, { error: 'size' })
    if (!data.saveTask(userId, id, task)) return json(507, { error: 'full' })
    return json(200, { ok: true })
  }

  return json(404, { error: 'not-found' })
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
const isBundle = (path: string) => /^\/(conoce\/)?assets\//.test(path)
const cacheControl = (path: string) =>
  isBundle(path) ? 'public, max-age=31536000, immutable' : 'no-cache'

/** The file, or an empty 304 when the browser already has this version (If-None-Match, compared weakly). */
function sendFile(req: Request, file: Response, cache: string): Response {
  file.headers.set('cache-control', cache)
  const etag = file.headers.get('etag')
  const known = req.headers.get('if-none-match')
  if (!etag || !known) return file
  const opaque = (tag: string) => tag.trim().replace(/^W\//, '')
  const match = known.trim() === '*' || known.split(',').some((tag) => opaque(tag) === opaque(etag))
  return match ? new Response(null, { status: 304, headers: { etag, 'cache-control': cache } }) : file
}

/** Tells the page that this server takes survey answers (src/features/notices/survey.ts looks for it). */
export const SURVEY_META = '<meta name="focus-space-survey" content="on" />'

/** `file` with a tag added to its head. Its ETag changes too, or a change in the tag would not reach open browsers. */
async function withMeta(file: Response, meta: string, mark: string): Promise<Response> {
  const headers = new Headers(file.headers)
  headers.delete('content-length')
  headers.set('content-type', 'text/html;charset=utf-8')
  const etag = headers.get('etag')
  if (etag) headers.set('etag', etag.replace(/"$/, `-${mark}"`))
  return new Response((await file.text()).replace('</head>', `${meta}</head>`), { headers })
}

/** `files`, with SURVEY_META in index.html. */
function withSurvey(files: Files): Files {
  return async (path) => {
    const file = await files(path)
    return file && path === '/index.html' ? withMeta(file, SURVEY_META, 'survey') : file
  }
}

/** The landing's pages that offer the installers: the landing itself and the one before the Windows installer. */
const WINDOWS_FILE = '/conoce/descargar.html'
const LANDING_PAGES = ['/conoce/index.html', WINDOWS_FILE]

/** `files`, with what there is to download in the landing. Asked every time: installers are uploaded with the server on. */
function withDownloads(files: Files, downloads: Downloads): Files {
  return async (path) => {
    const file = await files(path)
    if (!file || !LANDING_PAGES.includes(path)) return file
    const list = await listDownloads(downloads)
    return list ? withMeta(file, `<meta name="${DOWNLOADS_META}" content="${list}" />`, list.replace(/[^\w.]+/g, '-')) : file
  }
}

/** What an address of the app carries: a shared mix, a shortcut to a tab, the survey, a sign-in that came back refused. */
const APP_PARAMS = ['mix', 'tab', 'survey', 'account']

/**
 * GET / when the landing is the home page, or null to answer as always. The app is at /app, and the links to it that
 * were shared when it was here go on to it. The landing has this one address: /conoce, where it was, comes here.
 */
async function home(req: Request, url: URL, files: Files): Promise<Response | null> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return null
  if (/^\/conoce\/?$/.test(url.pathname)) return new Response(null, { status: 301, headers: { location: `/${url.search}`, 'cache-control': 'no-cache' } })
  if (url.pathname !== '/') return null
  if (APP_PARAMS.some((name) => url.searchParams.has(name))) return new Response(null, { status: 302, headers: { location: `/app${url.search}`, 'cache-control': 'no-cache' } })
  const landing = await files('/conoce/index.html')
  return landing && sendFile(req, landing, 'no-cache')
}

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
  if (file) return sendFile(req, file, cacheControl(path))
  // A missing bundle file (an old tab asking for a chunk the last deploy replaced) is a real 404: index.html in its
  // place would fail as a module with a confusing MIME-type error.
  if (isBundle(path)) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-cache' } })
  // Clean URLs for the few static pages (/privacy -> privacy.html), as Netlify does, and for the landing (/conoce).
  if (!path.slice(path.lastIndexOf('/')).includes('.')) {
    const page = (await files(`${path}.html`)) ?? (await files(`${path}/index.html`))
    if (page) return sendFile(req, page, 'no-cache')
  }
  // SPA: any other path gets the app, which routes on the client (like the Netlify /* -> /index.html rewrite).
  const index = await files('/index.html')
  if (!index) return new Response('Not found', { status: 404 })
  return sendFile(req, index, 'no-cache')
}

/**
 * The whole server: the built app from `files`, plus
 *   POST /api/feedback  stores an answer to the ideas survey, when `survey` is on;
 *   GET  /api/account/config  whether accounts are on, and which sign-in providers;
 *   /api/auth/*, /api/account/*  sign-in and the account's data, when `accounts` is given;
 *   GET  /descargar/*   the desktop app's installers, when `downloads` is given;
 *   GET  /api/health    answers 200 while the database responds (the Docker healthcheck).
 * `ip` only feeds the in-memory rate limit.
 */
export function createApp({
  store,
  files,
  limiter = rateLimiter(),
  accounts = null,
  survey = false,
  downloads = null,
  landingHome = false,
  accountsFailed = false,
  limits = {
    reads: rateLimiter(READS_PER_MINUTE, 60_000),
    writes: rateLimiter(WRITES_PER_MINUTE, 60_000),
    mediaReads: rateLimiter(MEDIA_READS_PER_MINUTE, 60_000),
    mediaWrites: rateLimiter(MEDIA_WRITES_PER_MINUTE, 60_000),
  },
}: {
  store: Store
  files: Files
  limiter?: Limiter
  accounts?: Accounts | null
  /** Whether to ask for ideas: off unless the server is told so, since a published image is run by other people. */
  survey?: boolean
  downloads?: Downloads | null
  /** Whether / is the landing: off, it is the app, as in the image other people run. The app is at /app either way. */
  landingHome?: boolean
  /** Accounts were asked for and could not start: the health check says so, though the app goes on without them. */
  accountsFailed?: boolean
  limits?: AccountLimits
}) {
  const surveyed = survey ? withSurvey(files) : files
  const pages = downloads ? withDownloads(surveyed, downloads) : surveyed
  async function route(req: Request, ip: string): Promise<Response> {
    const url = new URL(req.url)
    if (survey && url.pathname === '/api/feedback') return feedback(req, url, ip, store, limiter)
    // What the page offers: accounts and which providers. Asked at run time, so keys set later need no new build.
    // Off on any other host the app answers on (the sslip.io address): sign-in would fail there.
    if (url.pathname === '/api/account/config') {
      const on = accounts !== null && publicOrigin(req, url) === accounts.origin
      return json(200, { accounts: on, providers: on ? accounts.providers : [] })
    }
    if (accounts && url.pathname.startsWith('/api/auth/')) {
      const checked = await authRequest(req)
      return checked instanceof Response ? checked : accounts.handler(checked)
    }
    if (accounts && url.pathname.startsWith('/api/account/')) return accountData(req, url, accounts, limits)
    if (url.pathname === '/api/health') {
      try {
        store.ping()
        return json(200, accountsFailed ? { ok: true, accounts: 'failed' } : { ok: true })
      } catch {
        return json(503, { ok: false })
      }
    }
    if (url.pathname.startsWith('/api/')) return json(404, { error: 'not-found' })
    // Before the Windows installer, the page that says what Windows will warn about; without it, download() redirects.
    if (downloads && url.pathname === WINDOWS_PAGE && (req.method === 'GET' || req.method === 'HEAD')) {
      const page = await pages(WINDOWS_FILE)
      if (page) return sendFile(req, page, 'no-cache')
    }
    const installer = downloads && (await download(req, url.pathname, downloads))
    return installer || (landingHome && (await home(req, url, pages))) || staticFile(req, url, pages)
  }

  return async function handle(req: Request, ip = ''): Promise<Response> {
    const res = await route(req, ip)
    // Someone's session, tasks and settings: no browser or proxy keeps a copy.
    if (new URL(req.url).pathname.startsWith('/api/')) res.headers.set('cache-control', 'no-store')
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.headers.set(name, value)
    return res
  }
}
