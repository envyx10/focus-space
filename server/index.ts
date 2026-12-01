/**
 * Production server (the Dockerfile's CMD; locally `bun run dev:server`): serves dist/ and the survey endpoint.
 *
 *   PORT           port to listen on (8080)
 *   DATABASE_PATH  SQLite file with the survey answers (data/feedback.db; /data/feedback.db in the image)
 *   DIST_DIR       the built app (dist)
 */
import { stat } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { createApp, type Files } from './app'
import { openStore } from './store'

const PORT = Number(process.env.PORT ?? 8080)
const DIST = resolve(process.env.DIST_DIR ?? 'dist')
const DATABASE_PATH = process.env.DATABASE_PATH ?? 'data/feedback.db'

const files: Files = async (path) => {
  const full = resolve(DIST, `.${path}`)
  if (!full.startsWith(DIST + sep)) return null // ../ out of dist/
  const isFile = await stat(full).then((s) => s.isFile(), () => false)
  return isFile ? new Response(Bun.file(full)) : null
}

const store = openStore(DATABASE_PATH)
const app = createApp({ store, files })

const server = Bun.serve({
  port: PORT,
  hostname: '0.0.0.0',
  // Far above BODY_MAX: the endpoint answers 413 itself, this only stops huge uploads early.
  maxRequestBodySize: 64 * 1024,
  fetch(req, srv) {
    // Traefik sets X-Real-Ip to the client it saw (and appends it last to X-Forwarded-For).
    const forwarded = req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()
    const ip = req.headers.get('x-real-ip') ?? forwarded ?? srv.requestIP(req)?.address ?? ''
    return app(req, ip)
  },
  error(err) {
    console.error(err)
    return new Response('Internal error', { status: 500 })
  },
})

console.log(`focus-space: http://localhost:${server.port} · dist ${DIST} · db ${DATABASE_PATH}`)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void server.stop().then(() => {
      store.close()
      process.exit(0)
    })
  })
}
