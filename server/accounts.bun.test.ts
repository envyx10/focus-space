// Runs under `bun test` (better-auth on bun:sqlite): sign-up, sign-in and the account's data, end to end.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test'
import type { Database } from 'bun:sqlite'
import { claimEmail, MAX_SESSIONS, openAccounts, sweep, sweepMedia, unlinkOldClaims } from './accounts'
import { AUTH_MAX, createApp, rateLimiter } from './app'
import { openMedia, UNUSED_MS, type Media } from './media'
import { MEDIA_MAX } from './mediaRules'
import { openStore } from './store'
import { MAX_TASK_BYTES, openUserData, type UserData } from './userData'

const ORIGIN = 'http://localhost:8080'
let app: ReturnType<typeof createApp>
let db: Database
let data: UserData
let media: Media

beforeAll(async () => {
  const store = openStore(':memory:')
  db = store.db
  const accounts = await openAccounts(store.db, { BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-1234', BETTER_AUTH_URL: ORIGIN })
  data = accounts!.data
  media = accounts!.media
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

  it('changes only the fields sent, and refuses a task it no longer has', async () => {
    const cookie = await signUp('patch@example.com')
    await call('/api/account/tasks/t', { method: 'PUT', cookie, body: { ...task('t'), description: 'notes' } })
    expect((await call('/api/account/tasks/t', { method: 'PATCH', cookie, body: { done: true, id: 'other' } })).status).toBe(200)
    expect(await (await call('/api/account/tasks', { cookie })).json()).toEqual({ tasks: [{ ...task('t'), description: 'notes', done: true }] })
    expect((await call('/api/account/tasks/t', { method: 'PATCH', cookie, body: { done: 'yes' } })).status).toBe(400)
    await call('/api/account/tasks/t', { method: 'DELETE', cookie })
    const gone = await call('/api/account/tasks/t', { method: 'PATCH', cookie, body: { done: true } })
    expect([gone.status, await gone.json()]).toEqual([404, { error: 'no-task' }])
  })

  it('gives a person all their data, and to nobody else', async () => {
    const cookie = await signUp('copy@example.com')
    await call('/api/account/tasks/t', { method: 'PUT', cookie, body: task('t', 'mine') })
    await call('/api/account/prefs', { method: 'PUT', cookie, body: { accent: '#a78bfa' } })
    const res = await call('/api/account/export', { cookie })
    expect(res.headers.get('content-disposition')).toContain('attachment')
    expect(await res.json()).toMatchObject({ account: { email: 'copy@example.com' }, prefs: { accent: '#a78bfa' }, tasks: [task('t', 'mine')] })
    expect((await call('/api/account/export')).status).toBe(401)
  })

  it('deletes an account with everything in it, once its address confirms it, and leaves the others alone', async () => {
    const cookie = await signUp('bye@example.com')
    const other = await signUp('stays@example.com')
    const { id } = db.query<{ id: string }, [string]>('SELECT id FROM "user" WHERE email = ?').get('bye@example.com')!
    for (const c of [cookie, other]) {
      await call('/api/account/tasks/t', { method: 'PUT', cookie: c, body: task('t') })
      await call('/api/account/prefs', { method: 'PUT', cookie: c, body: { accent: '#a78bfa' } })
    }
    data.markClaimed(id)
    expect((await call('/api/account/me', { method: 'DELETE', cookie, body: { email: 'stays@example.com' } })).status).toBe(400)
    expect((await call('/api/account/me', { method: 'DELETE', cookie, origin: 'https://evil.example', body: { email: 'bye@example.com' } })).status).toBe(403)
    expect((await call('/api/account/me', { method: 'DELETE', cookie, body: { email: ' Bye@example.com ' } })).status).toBe(200)
    expect((await call('/api/account/tasks', { cookie })).status).toBe(401)
    // Every table that names a person, better-auth's and ours: a new one has to be added to the deletion.
    const tables = db.query<{ name: string }, []>(`SELECT name FROM sqlite_master WHERE type = 'table'`).all().map((t) => t.name)
    for (const table of tables) {
      const columns = db.query<{ name: string }, []>(`SELECT name FROM pragma_table_info('${table}')`).all().map((c) => c.name)
      const who = columns.find((c) => c === 'userId' || c === 'user_id') ?? (table === 'user' ? 'id' : null)
      if (who) expect(db.query(`SELECT 1 FROM "${table}" WHERE ${who} = ?`).all(id), table).toEqual([])
    }
    expect(await (await call('/api/account/tasks', { cookie: other })).json()).toEqual({ tasks: [task('t')] })
    expect((await signUp('bye@example.com')).length).toBeGreaterThan(0)
  })

  it('refuses a page that thinks it is on another account', async () => {
    const cookie = await signUp('now@example.com')
    const ask = (account: string) => app(new Request(`${ORIGIN}/api/account/tasks`, { headers: { cookie, 'x-account': account } }))
    expect((await ask('someone-else')).status).toBe(409)
    const { id } = db.query<{ id: string }, [string]>('SELECT id FROM "user" WHERE email = ?').get('now@example.com')!
    expect((await ask(id)).status).toBe(200)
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

describe('GitHub and Google', () => {
  const SITE = 'https://focus.example'
  const realFetch = globalThis.fetch
  let github = { id: 1, email: '', verified: false }
  let google = { sub: '', email: '', nonce: '' }
  let oauth: ReturnType<typeof createApp>
  let oauthDb: Database
  let from = 0

  const part = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
  // What each provider answers once the person has said yes there.
  const providers = async (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : String(input)
    if (url.includes('github.com/login/oauth/access_token')) return Response.json({ access_token: 'gho_x', scope: 'user:email', token_type: 'bearer' })
    if (url.endsWith('/user/emails')) return Response.json([{ email: github.email, primary: true, verified: github.verified }])
    if (url.endsWith('/user')) return Response.json({ id: github.id, login: 'x', name: 'x', email: github.email, avatar_url: '' })
    if (url.includes('oauth2.googleapis.com/token')) {
      const now = Math.floor(Date.now() / 1000)
      const claims = { ...google, email_verified: true, name: 'x', aud: 'g', iss: 'https://accounts.google.com', iat: now, exp: now + 600 }
      return Response.json({ access_token: 'ya29_x', id_token: `${part({ alg: 'RS256' })}.${part(claims)}.x`, token_type: 'bearer' })
    }
    throw new Error(`unexpected request to ${url}`)
  }

  beforeAll(() => void (globalThis.fetch = providers as typeof fetch))
  afterAll(() => void (globalThis.fetch = realFetch))
  beforeEach(async () => {
    const store = openStore(':memory:')
    oauthDb = store.db
    const accounts = await openAccounts(store.db, {
      BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-1234',
      BETTER_AUTH_URL: SITE,
      GITHUB_CLIENT_ID: 'a',
      GITHUB_CLIENT_SECRET: 'b',
      GOOGLE_CLIENT_ID: 'g',
      GOOGLE_CLIENT_SECRET: 'h',
    })
    oauth = createApp({ store, files: async () => null, accounts })
  })

  const ask = (path: string, init: { method?: string; cookie?: string; body?: unknown } = {}) =>
    oauth(
      new Request(SITE + path, {
        method: init.method ?? 'GET',
        headers: { 'content-type': 'application/json', origin: SITE, 'x-real-ip': `10.9.0.${++from}`, ...(init.cookie && { cookie: init.cookie }) },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      }),
    )
  const cookies = (res: Response) => res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
  /** The whole trip to the provider and back: where it lands, and the cookie it leaves. */
  const enter = async (provider: 'github' | 'google') => {
    const start = await ask('/api/auth/sign-in/social', { method: 'POST', body: { provider, callbackURL: `${SITE}/` } })
    const there = new URL(((await start.json()) as { url: string }).url)
    google.nonce = there.searchParams.get('nonce') ?? ''
    const back = await ask(`/api/auth/callback/${provider}?code=c&state=${there.searchParams.get('state')}`, { cookie: cookies(start) })
    return { to: back.headers.get('location') ?? '', cookie: cookies(back) }
  }
  const tasksOf = async (cookie: string) => (await ask('/api/account/tasks', { cookie })).status

  it('refuses an address the provider has not verified: it may be someone else’s', async () => {
    github = { id: 666, email: 'owner@example.test', verified: false }
    const visit = await enter('github')
    expect(visit.to).toContain('error=email_not_verified')
    expect(await tasksOf(visit.cookie)).toBe(401)
    expect(oauthDb.query('SELECT 1 FROM "user"').get()).toBeNull()
  })

  it('leaves no way in for whoever had the account before its owner proved the address', async () => {
    // An account made through GitHub with an unproved address, as earlier versions allowed.
    github = { id: 666, email: 'owner@example.test', verified: true }
    const before = await enter('github')
    expect(await tasksOf(before.cookie)).toBe(200)
    oauthDb.run('UPDATE "user" SET emailVerified = 0')
    github.verified = false

    google = { sub: 'owner', email: 'owner@example.test', nonce: '' }
    const owner = await enter('google')
    expect(await tasksOf(owner.cookie)).toBe(200)
    expect(await tasksOf(before.cookie)).toBe(401)
    expect(await tasksOf((await enter('github')).cookie)).toBe(401)
    expect(oauthDb.query('SELECT providerId FROM "account"').all()).toEqual([{ providerId: 'google' }])
  })

  it('still links two providers that both vouch for the same address', async () => {
    google = { sub: 'both', email: 'both@example.test', nonce: '' }
    await enter('google')
    github = { id: 7, email: 'both@example.test', verified: true }
    expect(await tasksOf((await enter('github')).cookie)).toBe(200)
    expect(oauthDb.query('SELECT 1 FROM "user"').all()).toHaveLength(1)
  })

  it('stores none of the provider’s tokens, on the first visit or a later one', async () => {
    google = { sub: 'tokens', email: 'tokens@example.test', nonce: '' }
    await enter('google')
    await enter('google')
    expect(oauthDb.query('SELECT accessToken, refreshToken, idToken FROM "account"').all()).toEqual([{ accessToken: null, refreshToken: null, idToken: null }])
  })
})

describe('limits', () => {
  it('does not let a password sign-in finish after its account was claimed', async () => {
    await signUp('race@example.test')
    const entering = call('/api/auth/sign-in/email', { method: 'POST', body: { email: 'race@example.test', password: 'correct horse' } })
    await Bun.sleep(5) // the password is being checked
    claimEmail(db, data, 'race@example.test')
    const cookie = (await entering).headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
    expect((await call('/api/account/tasks', { cookie })).status).toBe(401)
  })

  it('nor a change of password that was under way', async () => {
    for (const ms of [0, 20, 60]) {
      const email = `change${ms}@example.test`
      const cookie = await signUp(email)
      const changing = call('/api/auth/change-password', {
        method: 'POST',
        cookie,
        body: { currentPassword: 'correct horse', newPassword: 'another horse', revokeOtherSessions: true },
      })
      await Bun.sleep(ms)
      claimEmail(db, data, email)
      const after = (await changing).headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
      expect((await call('/api/account/tasks', { cookie: after || cookie })).status).toBe(401)
    }
  })

  it('refuses a change whose session ended while its body was arriving', async () => {
    const cookie = await signUp('held@example.test')
    let finish = () => {}
    const body = new ReadableStream({
      start(c) {
        const text = new TextEncoder().encode(JSON.stringify(task('planted')))
        c.enqueue(text.slice(0, 10))
        finish = () => (c.enqueue(text.slice(10)), c.close())
      },
    })
    const sending = app(new Request(`${ORIGIN}/api/account/tasks/planted`, { method: 'PUT', headers: { origin: ORIGIN, cookie, 'x-real-ip': '10.8.0.1' }, body }))
    await Bun.sleep(20)
    claimEmail(db, data, 'held@example.test')
    finish()
    expect((await sending).status).toBe(401)
    const { id } = db.query<{ id: string }, [string]>('SELECT id FROM "user" WHERE email = ?').get('held@example.test')!
    expect(data.tasks(id)).toEqual([])
  })

  it('keeps the newest sessions of an account, and only the start of a browser’s name', async () => {
    await signUp('many@example.test')
    const { id } = db.query<{ id: string }, [string]>('SELECT id FROM "user" WHERE email = ?').get('many@example.test')!
    for (let i = 0; i < MAX_SESSIONS + 5; i++)
      db.run('INSERT INTO "session" (id, token, userId, userAgent, expiresAt, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)', [`m${i}`, `m${i}`, id, '', new Date(Date.now() + 60_000).toISOString(), new Date(i).toISOString(), ''])
    const res = await app(
      new Request(`${ORIGIN}/api/auth/sign-in/email`, {
        method: 'POST',
        headers: { origin: ORIGIN, 'content-type': 'application/json', 'x-real-ip': '10.8.0.2', 'user-agent': 'x'.repeat(5000) },
        body: JSON.stringify({ email: 'many@example.test', password: 'correct horse' }),
      }),
    )
    expect(res.status).toBe(200)
    expect(db.query('SELECT 1 FROM "session" WHERE userId = ?').all(id)).toHaveLength(MAX_SESSIONS)
    expect(db.query<{ n: number }, [string]>('SELECT MAX(length(userAgent)) AS n FROM "session" WHERE userId = ?').get(id)!.n).toBe(300)
  })

  it('once, unlinks the accounts an earlier version may have handed over with a stranger still linked', async () => {
    const { db: old } = openStore(':memory:')
    await openAccounts(old, { BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-1234', BETTER_AUTH_URL: ORIGIN })
    const link = (userId: string, providerId: string) =>
      old.run('INSERT INTO "account" (id, accountId, providerId, userId, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)', [userId + providerId, 'x', providerId, userId, '', ''])
    for (const id of ['one', 'two']) old.run('INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)', [id, id, id, '', ''])
    link('one', 'google')
    link('two', 'google')
    link('two', 'github')
    unlinkOldClaims(old) // already done when the accounts opened
    expect(old.query('SELECT 1 FROM "account"').all()).toHaveLength(3)
    old.run('PRAGMA user_version = 0')
    unlinkOldClaims(old)
    expect(old.query('SELECT userId FROM "account"').all()).toEqual([{ userId: 'one' }])
  })

  it('refuses a sign-in request that is too big before any of it is stored', async () => {
    const res = await call('/api/auth/sign-in/social', { method: 'POST', body: { provider: 'google', callbackURL: `${ORIGIN}/${'x'.repeat(AUTH_MAX)}` } })
    expect(res.status).toBe(413)
    expect(db.query('SELECT 1 FROM "verification"').get()).toBeNull()
  })

  it('sweeps away unfinished sign-ins and expired sessions, and nothing else', async () => {
    const cookie = await signUp('sweep@example.test')
    const add = (id: string, at: number) =>
      db.run('INSERT INTO "verification" (id, identifier, value, expiresAt, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)', [id, id, 'v', new Date(at).toISOString(), '', ''])
    add('old', Date.now() - 1000)
    add('new', Date.now() + 60_000)
    sweep(db)
    expect(db.query('SELECT id FROM "verification"').all()).toEqual([{ id: 'new' }])
    expect((await call('/api/account/tasks', { cookie })).status).toBe(200)
    sweep(db, new Date(Date.now() + 61 * 24 * 60 * 60_000))
    expect((await call('/api/account/tasks', { cookie })).status).toBe(401)
  })

  it('counts each account’s requests apart', async () => {
    const store = openStore(':memory:')
    const accounts = await openAccounts(store.db, { BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-1234', BETTER_AUTH_URL: ORIGIN })
    const real = app
    app = createApp({ store, files: async () => null, accounts, limits: { reads: rateLimiter(2), writes: rateLimiter(1) } })
    try {
      const a = await signUp('busy@example.test')
      const b = await signUp('calm@example.test')
      const read = async (cookie: string) => (await call('/api/account/tasks', { cookie })).status
      expect([await read(a), await read(a), await read(a), await read(b)]).toEqual([200, 200, 429, 200])
      const write = async () => (await call('/api/account/tasks/t', { method: 'PUT', body: task('t'), cookie: a })).status
      expect([await write(), await write()]).toEqual([200, 429])
    } finally {
      app = real
    }
  })

  it('stops growing at the whole database’s limit, but still lets people read, trim and delete', () => {
    const { db: full } = openStore(':memory:')
    const roomy = openUserData(full)
    expect(roomy.saveTask('u', 't', task('t', 'a long text'))).toBe(true)
    expect(roomy.savePrefs('u', { accent: '#a78bfa' })).toBe(true)
    const tight = openUserData(full, 1)
    expect(tight.saveTask('u', 'other', task('other'))).toBe(false)
    expect(tight.savePrefs('u', { accent: '#a78bfa', font: 'syne' })).toBe(false)
    expect(tight.saveTask('u', 't', task('t', 'short'))).toBe(true)
    expect(JSON.parse(tight.tasksJson('u'))).toEqual([task('t', 'short')])
    tight.removeTask('u', 't')
    expect(tight.tasksJson('u')).toBe('[]')
  })

  describe('images and whiteboards', () => {
    const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
    const board = (...ids: string[]) => new TextEncoder().encode(JSON.stringify({ elements: ids.map((id) => ({ id })), files: {} }))
    const img = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
    const send = (path: string, cookie: string, body: Uint8Array | ReadableStream, rev = 0, origin = ORIGIN) =>
      app(new Request(`${ORIGIN}/api/account/media/${path}`, { method: 'PUT', headers: { cookie, origin, 'x-rev': String(rev) }, body: body as Uint8Array<ArrayBuffer> }))
    const read = (path: string, cookie: string) => call(`/api/account/media/${path}`, { cookie })
    const userOf = (email: string) => db.query<{ id: string }, [string]>('SELECT id FROM "user" WHERE email = ?').get(email)!.id

    it('keeps them per account, and never serves them as a page', async () => {
      const a = await signUp('m1@example.test')
      const b = await signUp('m2@example.test')
      expect((await send(`image/${img(1)}`, a, PNG)).status).toBe(200)
      const res = await read(`image/${img(1)}`, a)
      expect(new Uint8Array(await res.arrayBuffer())).toEqual(PNG)
      expect(res.headers.get('content-type')).toBe('application/octet-stream')
      expect(res.headers.get('content-disposition')).toBe('attachment')
      expect(res.headers.get('x-content-type-options')).toBe('nosniff')
      expect((await read(`image/${img(1)}`, b)).status).toBe(404)
      expect(await (await call('/api/account/media', { cookie: a })).json()).toEqual({ media: [{ kind: 'image', id: img(1), rev: 1 }] })
      expect((await read(`image/${img(1)}`, '')).status).toBe(401)
    })

    it('takes only what is an image or a board, from the app and not too big', async () => {
      const c = await signUp('m3@example.test')
      const text = (t: string) => new TextEncoder().encode(t)
      expect((await send(`image/${img(1)}`, c, text('<svg onload=alert(1)>'))).status).toBe(400)
      expect((await send('board/t', c, text('{"elements":1,"files":{}}'))).status).toBe(400)
      expect((await send('board/t', c, text('not json'))).status).toBe(400)
      expect((await send('image/not-an-id', c, PNG)).status).toBe(400)
      expect((await send('board/t', c, board('x'), 0, 'https://evil.example')).status).toBe(403)
      const long = new ReadableStream({ start: (o) => (o.enqueue(new Uint8Array(MEDIA_MAX)), o.enqueue(new Uint8Array(9)), o.close()) })
      expect((await send('board/t', c, long)).status).toBe(413)
      expect(media.list(userOf('m3@example.test'))).toEqual([])
    })

    it('refuses a board drawn over an older version, and says which one it has', async () => {
      const c = await signUp('m4@example.test')
      expect(await (await send('board/t', c, board('a'))).json()).toEqual({ rev: 1 })
      expect(await (await send('board/t', c, board('a', 'b'), 1)).json()).toEqual({ rev: 2 })
      const late = await send('board/t', c, board('a', 'c'), 1)
      expect([late.status, await late.json()]).toEqual([409, { error: 'rev', rev: 2 }])
      expect((await read('board/t?have=2', c)).status).toBe(204)
      const now = await read('board/t?have=1', c)
      expect([now.headers.get('x-rev'), ((await now.json()) as { elements: unknown[] }).elements.length]).toEqual(['2', 2])
      // One this server no longer has: the sender starts over.
      expect(await (await send('board/gone', c, board('a'), 7)).json()).toEqual({ error: 'rev', rev: 0 })
    })

    it('has a limit per account and one for all, which still let anyone make room', () => {
      const m = openMedia(':memory:', { account: 100, newAccount: 40, total: 1024 ** 3 })
      expect(m.save('u', 'board', 'a', new Uint8Array(80), 0)).toEqual({ rev: 1 })
      expect(m.save('u', 'board', 'b', new Uint8Array(30), 0)).toBe('account-full')
      expect(m.save('other', 'board', 'b', new Uint8Array(30), 0)).toEqual({ rev: 1 })
      expect(m.save('just made', 'board', 'b', new Uint8Array(50), 0, Date.now())).toBe('account-full')
      expect(m.save('u', 'board', 'a', new Uint8Array(20), 1)).toEqual({ rev: 2 })
      expect(m.save('u', 'board', 'b', new Uint8Array(30), 0)).toEqual({ rev: 1 })
      expect(openMedia(':memory:', { account: 100, newAccount: 40, total: 1 }).save('u', 'board', 'a', new Uint8Array(5), 0)).toBe('full')
    })

    it('deletes what no task has used for a week, and not what is back in use', () => {
      const m = openMedia(':memory:')
      for (const id of ['kept', 'undone', 'gone']) m.save('u', 'board', id, board(id), 0)
      const using = (...ids: string[]) => ({ boards: new Set(ids), images: new Set<string>() })
      m.sweep('u', using('kept'), UNUSED_MS, 1000)
      m.sweep('u', using('kept', 'undone'), UNUSED_MS, 2000)
      expect(m.list('u')).toHaveLength(3)
      m.sweep('u', using('kept'), UNUSED_MS, 1000 + UNUSED_MS)
      expect(m.list('u').map((x) => x.id)).toEqual(['kept', 'undone'])
    })

    it('are cleared for everyone, whether or not they come back', async () => {
      const c = await signUp('m7@example.test')
      const id = userOf('m7@example.test')
      await call('/api/account/tasks/t', { method: 'PUT', body: { ...task('t'), description: `![x](fs-img:${img(7)})` }, cookie: c })
      for (const path of ['board/t', 'board/loose']) await send(path, c, board('a'))
      for (const n of [7, 8]) await send(`image/${img(n)}`, c, PNG)
      await sweepMedia(data, media)
      media.db.run('UPDATE media SET unused_since = unused_since - ?', [UNUSED_MS])
      await sweepMedia(data, media)
      expect(media.list(id).map((x) => x.id).sort()).toEqual([img(7), 't'].sort())
    })

    it('those of no task are gone when the address’s owner claims the account', async () => {
      const c = await signUp('m8@example.test')
      const id = userOf('m8@example.test')
      await send('board/planted', c, board('a'))
      claimEmail(db, data, 'm8@example.test')
      expect(media.list(id)).toEqual([])
      expect(data.claimPending(id)).toBe(false)
    })

    it('go in the copy of someone’s data, and away with the account', async () => {
      const c = await signUp('m5@example.test')
      const id = userOf('m5@example.test')
      await call('/api/account/tasks/t', { method: 'PUT', body: task('t'), cookie: c })
      await send(`image/${img(5)}`, c, PNG)
      await send('board/t', c, board('a'))
      const copy = (await (await call('/api/account/export', { cookie: c })).json()) as { tasks: unknown[]; media: unknown[] }
      expect(copy.tasks).toHaveLength(1)
      expect(copy.media).toEqual([
        { kind: 'image', id: img(5), data: Buffer.from(PNG).toString('base64') },
        { kind: 'board', id: 't', data: { elements: [{ id: 'a' }], files: {} } },
      ])
      expect((await call('/api/account/me', { method: 'DELETE', cookie: c, body: { email: 'm5@example.test' } })).status).toBe(200)
      expect(media.list(id)).toEqual([])
    })

    it('are discarded with the tasks of a claimed account', async () => {
      const c = await signUp('m6@example.test')
      const id = userOf('m6@example.test')
      await call('/api/account/tasks/planted', { method: 'PUT', body: task('planted', `x`), cookie: c })
      await send('board/planted', c, board('a'))
      await send(`image/${img(6)}`, c, PNG)
      data.markClaimed(id)
      await call('/api/account/tasks/mine', { method: 'PUT', body: task('mine'), cookie: c })
      await send('board/mine', c, board('b'))
      await call('/api/account/claim', { method: 'POST', body: { discard: true }, cookie: c })
      expect(media.list(id).map((x) => x.id)).toEqual(['mine'])
    })
  })

  it('tells browsers and proxies to keep no copy of an answer', async () => {
    const cookie = await signUp('nostore@example.test')
    for (const path of ['/api/auth/get-session', '/api/account/tasks']) expect((await call(path, { cookie })).headers.get('cache-control')).toBe('no-store')
  })
})
