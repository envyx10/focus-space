// Runs under `bun test` (better-auth on bun:sqlite): sign-up, sign-in and the account's data, end to end.
import { beforeAll, describe, expect, it } from 'bun:test'
import { openAccounts } from './accounts'
import { createApp } from './app'
import { openStore } from './store'

const ORIGIN = 'http://localhost:8080'
let app: ReturnType<typeof createApp>

beforeAll(async () => {
  const store = openStore(':memory:')
  const accounts = await openAccounts(store.db, { BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-1234', BETTER_AUTH_URL: ORIGIN })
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
