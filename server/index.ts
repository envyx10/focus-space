/**
 * Production server (the Dockerfile's CMD; locally `bun run dev:server`): serves dist/, the survey endpoint and, when
 * BETTER_AUTH_SECRET is set, accounts (see server/accounts.ts for their variables).
 *
 *   PORT           port to listen on (8080)
 *   DATABASE_PATH  SQLite file with the survey answers and the accounts (data/feedback.db; /data/feedback.db in the image)
 *                  (the accounts' images and whiteboards go in media.db, next to it)
 *   DIST_DIR       the built app (dist)
 *   DOWNLOADS_DIR  the desktop app's installers, served under /descargar (a `downloads` folder next to the database)
 *   BACKUP_DAYS    daily copies of the database to keep next to it (7; 0 for none)
 *   TRUST_PROXY    0 when no proxy is in front, so nobody makes up their own address (1)
 *   SURVEY         1 to show the ideas survey and store its answers (off)
 *   LANDING_HOME   1 to have the landing at / (off: the app is there); the app is at /app either way
 */
import { stat } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import { openAccounts } from './accounts'
import { createApp, type Files } from './app'
import { startBackups } from './backup'
import { downloadsFrom } from './downloads'
import { openMedia } from './media'
import { MEDIA_MAX } from './mediaRules'
import { openStore } from './store'

const PORT = Number(process.env.PORT ?? 8080)
const DIST = resolve(process.env.DIST_DIR ?? 'dist')
const DATABASE_PATH = process.env.DATABASE_PATH ?? 'data/feedback.db'
const DOWNLOADS_DIR = resolve(process.env.DOWNLOADS_DIR ?? join(dirname(DATABASE_PATH), 'downloads'))
const BACKUP_DAYS = Number(process.env.BACKUP_DAYS ?? 7)
const TRUST_PROXY = process.env.TRUST_PROXY !== '0'

// ETags by content, so a deploy that leaves a sound as it was does not make anyone download it again (its mtime does
// change). Each file is hashed once, on its first request. Weak: the proxy may gzip the body.
const etags = new Map<string, Promise<string>>()
function etagOf(full: string, version: string): Promise<string> {
  const key = `${full}:${version}`
  let etag = etags.get(key)
  if (!etag) {
    etag = Bun.file(full).bytes().then((bytes) => `W/"${Bun.hash(bytes).toString(36)}"`)
    etag.catch(() => etags.delete(key)) // a failed read is tried again
    etags.set(key, etag)
  }
  return etag
}

const files: Files = async (path) => {
  const full = resolve(DIST, `.${path}`)
  if (!full.startsWith(DIST + sep)) return null // ../ out of dist/
  const info = await stat(full).catch(() => null)
  if (!info?.isFile()) return null
  return new Response(Bun.file(full), { headers: { etag: await etagOf(full, `${info.mtimeMs}-${info.size}`) } })
}

const store = openStore(DATABASE_PATH)
// A broken accounts setup (a bad variable, a refused migration) must not take the app down: it runs local-only.
let accountsFailed = false
const MEDIA_PATH = DATABASE_PATH === ':memory:' ? ':memory:' : join(dirname(DATABASE_PATH), 'media.db')
let media: ReturnType<typeof openMedia> | null = null
const open = async () => (process.env.BETTER_AUTH_SECRET ? openAccounts(store.db, process.env, (media = openMedia(MEDIA_PATH))) : null)
const accounts = await open().catch((err: unknown) => {
  accountsFailed = true
  console.error('accounts: could not start, running without them', err)
  return null
})
const survey = process.env.SURVEY === '1'
const app = createApp({ store, files, accounts, survey, downloads: downloadsFrom(DOWNLOADS_DIR), landingHome: process.env.LANDING_HOME === '1', accountsFailed })
if (DATABASE_PATH !== ':memory:') startBackups(DATABASE_PATH, BACKUP_DAYS)
// Two copies are enough of these, which weigh far more.
if (media && MEDIA_PATH !== ':memory:') startBackups(MEDIA_PATH, Math.min(BACKUP_DAYS, 2), 'backups-media')

const server = Bun.serve({
  port: PORT,
  hostname: '0.0.0.0',
  // The longest Bun takes. By default it drops a connection after 10 s without moving a byte, and a download stalls longer
  // than that on a poor connection. For the whole server: srv.timeout(req) does not reach a file being sent.
  idleTimeout: 255,
  // Above MEDIA_MAX (the largest body any endpoint takes): they answer 413 themselves, this only stops huge uploads early.
  maxRequestBodySize: MEDIA_MAX + 64 * 1024,
  fetch(req, srv) {
    // Traefik sets X-Real-Ip to the client it saw (and appends it last to X-Forwarded-For).
    const direct = srv.requestIP(req)?.address ?? ''
    const forwarded = req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()
    const ip = TRUST_PROXY ? (req.headers.get('x-real-ip') ?? forwarded ?? direct) : direct
    // better-auth's rate limit reads X-Real-Ip: without a proxy in front it is the socket's address.
    if (ip && req.headers.get('x-real-ip') !== ip) {
      const headers = new Headers(req.headers)
      headers.set('x-real-ip', ip)
      req = new Request(req, { headers })
    }
    return app(req, ip)
  },
  error(err) {
    console.error(err)
    return new Response('Internal error', { status: 500 })
  },
})

console.log(`focus-space: http://localhost:${server.port} · dist ${DIST} · db ${DATABASE_PATH} · accounts ${accounts ? `on (${accounts.providers.join(', ') || 'email only'})` : 'off'} · survey ${survey ? 'on' : 'off'}`)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void server.stop().then(() => {
      store.close()
      media?.close()
      process.exit(0)
    })
  })
}
