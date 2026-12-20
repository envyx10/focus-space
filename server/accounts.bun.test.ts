// Runs under `bun test` (better-auth on bun:sqlite): sign-up, sign-in and the account's data, end to end.
import { beforeAll, describe, expect, it } from 'bun:test'
import type { Database } from 'bun:sqlite'
import { claimEmail, openAccounts } from './accounts'
import { createApp } from './app'
import { openStore } from './store'
import { MAX_TASK_BYTES, openUserData, type UserData } from './userData'

const ORIGIN = 'http://localhost:8080'
let app: ReturnType<typeof createApp>
let db: Database
let data: UserData

beforeAll(async () => {
  const store = openStore(':memory:')
  db = store.db
  const accounts = await openAccounts(store.db, { BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-1234', BETTER_AUTH_URL: ORIGIN })
  data = accounts!.data
  app = createApp({ store, files: async () => null, accounts })
})

let ip = 0
const call = (path: string, init: { method?: string; body?: unknown; cookie?: string; origin?: string | null } = {}) => {
  // A new client address each time: better-auth's rate limit (a few sign-ups per address) is not what is tested here.
  const headers: Record<string, string> = { 'content-type': 'application/json', 'x-real-ip': `10.0.0.${++ip}` }
  if (init.origin !== null) headers.origin = init.origin ?? ORIGIN
  if (init.cookie) headers.cookie = init.cookie
  return app(new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) }))
}

/** Signs up and returns the session cookie. */
async function signUp(email: string): Promise<string> {
  const res = await call('/api/auth/sign-up/email', { method: 'POST', body: { email, password: 'correct horse', name: email.split('@')[0] } })
  expect(res.status).toBe(200)
  const cookie = res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
  expect(cookie).toContain('session_token')
  return cookie
}

const task = (id: string, text = 'x') => ({ id, text, done: false, active: false, createdAt: '2026-12-20T10:00:00.000Z' })

describe('accounts', () => {
  it('reports accounts on, without providers when no keys are set', async () => {
    expect(await (await call('/api/account/config')).json()).toEqual({ accounts: true, providers: [] })
  })

  it('signs up, signs in and refuses a wrong password', async () => {
    await signUp('ana@example.com')
    const again = await call('/api/auth/sign-up/email', { method: 'POST', body: { email: 'ana@example.com', password: 'other password', name: 'x' } })
    expect(again.status).toBeGreaterThanOrEqual(400)
    const ok = await call('/api/auth/sign-in/email', { method: 'POST', body: { email: 'ana@example.com', password: 'correct horse' } })
    expect(ok.status).toBe(200)
    const bad = await call('/api/auth/sign-in/email', { method: 'POST', body: { email: 'ana@example.com', password: 'wrong password' } })
    expect(bad.status).toBe(401)
  })

  it('keeps each account’s tasks and prefs apart, even with the same task id', async () => {
    const a = await signUp('a@example.com')
    const b = await signUp('b@example.com')
    expect((await call('/api/account/tasks/t1', { method: 'PUT', body: task('t1', 'mine'), cookie: a })).status).toBe(200)
    expect((await call('/api/account/tasks/t1', { method: 'PUT', body: task('t1', 'theirs'), cookie: b })).status).toBe(200)
    expect(await (await call('/api/account/tasks', { cookie: a })).json()).toEqual({ tasks: [task('t1', 'mine')] })
    expect(await (await call('/api/account/tasks', { cookie: b })).json()).toEqual({ tasks: [task('t1', 'theirs')] })

    expect(await (await call('/api/account/prefs', { cookie: a })).json()).toEqual({ prefs: null })
    await call('/api/account/prefs', { method: 'PUT', body: { accent: '#a78bfa' }, cookie: a })
    expect(await (await call('/api/account/prefs', { cookie: a })).json()).toEqual({ prefs: { accent: '#a78bfa' } })
    expect(await (await call('/api/account/prefs', { cookie: b })).json()).toEqual({ prefs: null })

    expect((await call('/api/account/tasks/t1', { method: 'DELETE', cookie: b })).status).toBe(200)
    expect(await (await call('/api/account/tasks', { cookie: b })).json()).toEqual({ tasks: [] })
    expect(await (await call('/api/account/tasks', { cookie: a })).json()).toEqual({ tasks: [task('t1', 'mine')] })
  })

  it('refuses signed-out requests, other origins and malformed tasks', async () => {
    const a = await signUp('c@example.com')
    expect((await call('/api/account/tasks')).status).toBe(401)
    expect((await call('/api/account/tasks/t2', { method: 'PUT', body: task('t2'), cookie: a, origin: 'https://evil.example' })).status).toBe(403)
    expect((await call('/api/account/tasks/t2', { method: 'PUT', body: task('t2'), cookie: a, origin: null })).status).toBe(403)
    expect((await call('/api/account/tasks/t2', { method: 'PUT', body: task('other-id'), cookie: a })).status).toBe(400)
    expect((await call('/api/account/tasks/t2', { method: 'PUT', body: { id: 't2' }, cookie: a })).status).toBe(400)
  })

  it('caps the bytes an account’s tasks take together', async () => {
    const cookie = await signUp('quota@example.test')
    const big = 'x'.repeat(120_000)
    const fits = Math.floor(MAX_TASK_BYTES / 120_200)
    for (let i = 0; i < fits; i++) {
      expect((await call(`/api/account/tasks/q${i}`, { method: 'PUT', cookie, body: task(`q${i}`, big) })).status).toBe(200)
    }
    expect((await call('/api/account/tasks/over', { method: 'PUT', cookie, body: task('over', big) })).status).toBe(507)
    // Replacing a task already counted still works.
    expect((await call('/api/account/tasks/q0', { method: 'PUT', cookie, body: task('q0', 'short') })).status).toBe(200)
  })

  it('hands an unverified password account to the owner a provider vouches for', async () => {
    const squatter = await signUp('claimed@example.test')
    expect((await call('/api/account/tasks/t1', { method: 'PUT', cookie: squatter, body: task('t1') })).status).toBe(200)
    claimEmail(db, data, 'Claimed@Example.test')
    // The password and the sessions made with it are gone; the address is verified, so the provider links to it.
    expect((await call('/api/account/tasks', { cookie: squatter })).status).toBe(401)
    const signIn = await call('/api/auth/sign-in/email', { method: 'POST', body: { email: 'claimed@example.test', password: 'correct horse' } })
    expect(signIn.status).toBe(401)
    const user = db.query<{ id: string; emailVerified: number }, []>(`SELECT id, emailVerified FROM "user" WHERE email = 'claimed@example.test'`).get()
    expect(user?.emailVerified).toBe(1)
    expect(db.query('SELECT 1 FROM user_task WHERE user_id = ?').all(user!.id)).toHaveLength(1)
  })

  it('asks the owner about a claimed account’s data, and keeps or discards it', async () => {
    const claim = async (email: string) => {
      const cookie = await signUp(email)
      expect((await call('/api/account/tasks/p1', { method: 'PUT', cookie, body: task('p1', 'planted') })).status).toBe(200)
      expect((await call('/api/account/prefs', { method: 'PUT', cookie, body: { podcastUrl: 'https://example.test' } })).status).toBe(200)
      claimEmail(db, data, email)
      return db.query<{ id: string }, [string]>('SELECT id FROM "user" WHERE email = ?').get(email)!.id
    }
    const kept = await claim('keep@example.test')
    expect(data.claimPending(kept)).toBe(true)
    data.resolveClaim(kept, false)
    expect(data.claimPending(kept)).toBe(false)
    expect(data.tasks(kept)).toHaveLength(1)

    const wiped = await claim('wipe@example.test')
    data.resolveClaim(wiped, true)
    expect(data.claimPending(wiped)).toBe(false)
    expect(data.tasks(wiped)).toEqual([])
    expect(data.prefs(wiped)).toBeNull()
  })

  it('discards only what the claimed account held, never what its owner added since', async () => {
    const cookie = await signUp('owner-adds@example.test')
    expect((await call('/api/account/tasks/planted', { method: 'PUT', cookie, body: task('planted', 'planted') })).status).toBe(200)
    expect((await call('/api/account/prefs', { method: 'PUT', cookie, body: { podcastUrl: 'https://planted.example' } })).status).toBe(200)
    claimEmail(db, data, 'owner-adds@example.test')
    const id = db.query<{ id: string }, [string]>('SELECT id FROM "user" WHERE email = ?').get('owner-adds@example.test')!.id
    // The owner's browser folds its own tasks and prefs in before answering (an older tab, or another device).
    data.saveTask(id, 'mine', task('mine', 'mine'))
    data.savePrefs(id, { podcastUrl: 'https://mine.example' })
    data.resolveClaim(id, true)
    expect(data.tasks(id)).toEqual([task('mine', 'mine')])
    expect(data.prefs(id)).toEqual({ podcastUrl: 'https://mine.example' })
  })

  it('drops claims made before what they held was recorded, keeping all their data', async () => {
    await signUp('old-claim@example.test')
    const id = db.query<{ id: string }, [string]>('SELECT id FROM "user" WHERE email = ?').get('old-claim@example.test')!.id
    data.saveTask(id, 'mixed', task('mixed', 'mixed'))
    db.run('INSERT INTO user_claim (user_id) VALUES (?)', [id])
    const reopened = openUserData(db)
    expect(reopened.claimPending(id)).toBe(false)
    expect(reopened.tasks(id)).toEqual([task('mixed', 'mixed')])
  })

  it('does not ask about a claimed account that held nothing', async () => {
    await signUp('empty@example.test')
    claimEmail(db, data, 'empty@example.test')
    const id = db.query<{ id: string }, [string]>('SELECT id FROM "user" WHERE email = ?').get('empty@example.test')!.id
    expect(data.claimPending(id)).toBe(false)
  })

  it('answers the claim question over HTTP for the signed-in user only', async () => {
    const cookie = await signUp('http-claim@example.test')
    expect(await (await call('/api/account/claim', { cookie })).json()).toEqual({ pending: false })
    expect((await call('/api/account/claim', { method: 'POST', cookie, body: { discard: 'yes' } })).status).toBe(400)
    expect((await call('/api/account/claim', { method: 'POST', cookie, origin: 'https://evil.example', body: { discard: true } })).status).toBe(403)
    expect((await call('/api/account/claim', { method: 'POST', cookie, body: { discard: false } })).status).toBe(200)
    expect((await call('/api/account/claim')).status).toBe(401)
  })

  it('leaves a verified account alone', async () => {
    await signUp('verified@example.test')
    db.run(`UPDATE "user" SET emailVerified = 1 WHERE email = 'verified@example.test'`)
    claimEmail(db, data, 'verified@example.test')
    const signIn = await call('/api/auth/sign-in/email', { method: 'POST', body: { email: 'verified@example.test', password: 'correct horse' } })
    expect(signIn.status).toBe(200)
  })

  it('stays off without a secret', async () => {
    expect(await openAccounts(openStore(':memory:').db, {})).toBeNull()
  })
})

describe('accounts on another host', () => {
  it('reports accounts off where sign-in cannot work (the sslip.io address)', async () => {
    const res = await app(new Request('http://focus.1.2.3.4.sslip.io/api/account/config'))
    expect(await res.json()).toEqual({ accounts: false, providers: [] })
  })
})
