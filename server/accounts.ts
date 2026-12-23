/**
 * Accounts on the self-hosted server: better-auth on the same SQLite file as the survey, plus what each account keeps
 * (server/userData.ts). Only server/index.ts imports this file, so the Vitest suite never loads bun:sqlite.
 *
 *   BETTER_AUTH_SECRET    turns accounts on (32+ random characters: `openssl rand -base64 32`); without it they stay off
 *   BETTER_AUTH_URL       the public origin, e.g. https://focuspace.es (http://localhost:8080 by default)
 *   GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET   "Continue with GitHub", only when both are set
 *   GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET   "Continue with Google", only when both are set
 */
import type { Database } from 'bun:sqlite'
import { betterAuth, type BetterAuthOptions } from 'better-auth'
import { getMigrations } from 'better-auth/db/migration'
import { github, google, type GithubOptions, type GoogleOptions } from 'better-auth/social-providers'
import type { Accounts, Provider } from './app'
import { openMedia, type Media } from './media'
import { inUse } from './mediaRules'
import { openUserData, type UserData } from './userData'

type Env = Record<string, string | undefined>

/**
 * A provider has just proved that someone owns `email`. An account whose address was never proved (a password sign-up,
 * which sends no email, or a provider that didn't vouch for it) may belong to anyone: it is handed to the owner. Every
 * way into it and its sessions go (whoever had them loses it) and the address becomes verified, so better-auth then
 * links the provider to it and its owner finds its tasks and settings there.
 */
export function claimEmail(db: Database, data: Pick<UserData, 'markClaimed'>, email: string): void {
  const user = db
    .query<{ id: string }, [string]>('SELECT id FROM "user" WHERE lower(email) = ? AND emailVerified = 0')
    .get(email.toLowerCase())
  if (!user) return
  db.transaction(() => {
    db.run('DELETE FROM "account" WHERE userId = ?', [user.id])
    db.run('DELETE FROM "session" WHERE userId = ?', [user.id])
    db.run('UPDATE "user" SET emailVerified = 1 WHERE id = ?', [user.id])
    // Whoever had the account may have put tasks, mixes or a link there: the owner decides whether to keep them.
    data.markClaimed(user.id)
  })()
}

/** The provider's user info as it came, after claimEmail for the address it says it verified. */
function claimed<T extends { user: { email?: string | null; emailVerified: boolean } } | null>(db: Database, data: UserData, info: T): T {
  if (info?.user.email && info.user.emailVerified) claimEmail(db, data, info.user.email)
  return info
}

function socialProviders(db: Database, data: UserData, env: Env) {
  const out: { github?: GithubOptions; google?: GoogleOptions } = {}
  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    const keys = { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET }
    const own = github(keys)
    out.github = { ...keys, getUserInfo: async (token) => claimed(db, data, await own.getUserInfo(token)) }
  }
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    const keys = { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET }
    const own = google(keys)
    out.google = { ...keys, getUserInfo: async (token) => claimed(db, data, await own.getUserInfo(token)) }
  }
  return out
}

/** The provider tokens better-auth would keep. Only the sign-in itself needs them, so none is stored. */
const NO_TOKENS = { accessToken: null, refreshToken: null, idToken: null, accessTokenExpiresAt: null, refreshTokenExpiresAt: null }

/** Deletes sign-ins that were started and never finished, and expired sessions: better-auth leaves them there. */
export function sweep(db: Database, now = new Date()): void {
  db.run('DELETE FROM "verification" WHERE expiresAt < ?', [now.toISOString()])
  db.run('DELETE FROM "session" WHERE expiresAt < ?', [now.toISOString()])
}
const SWEEP_MS = 60 * 60_000
const MEDIA_SWEEP_MS = 6 * 60 * 60_000

/** Sessions one account keeps, the newest first: far above real use, it only stops a script from piling them up. */
export const MAX_SESSIONS = 50
/** What is kept of the browser's name in a session: as it comes, it could be thousands of characters. */
const AGENT_MAX = 300

/** The requests that open a session by knowing the password. */
const BY_PASSWORD = new Set<string | undefined>(['/sign-in/email', '/change-password'])

/**
 * Once per database: until this version, claimEmail left a provider's link made with an unproved address in place, and
 * nothing tells those from two links made by the owner. Accounts with more than one lose them and their sessions; a
 * provider that vouches for the address is linked again the next time its owner comes in with it.
 */
export function unlinkOldClaims(db: Database): void {
  const { user_version } = db.query<{ user_version: number }, []>('PRAGMA user_version').get()!
  if (user_version >= 1) return
  db.transaction(() => {
    const twice = db
      .query<{ userId: string }, []>(`SELECT userId FROM "account" WHERE providerId <> 'credential' GROUP BY userId HAVING COUNT(*) > 1`)
      .all()
    for (const { userId } of twice) {
      db.run(`DELETE FROM "account" WHERE userId = ? AND providerId <> 'credential'`, [userId])
      db.run('DELETE FROM "session" WHERE userId = ?', [userId])
    }
    db.run('PRAGMA user_version = 1')
  })()
}

export function authOptions(db: Database, data: UserData, env: Env) {
  const hasPassword = (userId: string) => db.query(`SELECT 1 FROM "account" WHERE userId = ? AND providerId = 'credential'`).get(userId) !== null
  const baseURL = (env.BETTER_AUTH_URL || 'http://localhost:8080').replace(/\/+$/, '')
  return {
    database: db,
    secret: env.BETTER_AUTH_SECRET,
    baseURL,
    // Any OAuth failure (refused consent, expired state, an email that has a password account) comes back to the app,
    // which reads ?account=error&error=<code>, instead of better-auth's own error page.
    onAPIError: { errorURL: `${baseURL}/?account=error` },
    emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128 },
    socialProviders: socialProviders(db, data, env),
    user: {
      // An address the provider doesn't vouch for may be someone else's: no account is made, linked or opened with it.
      validateUserInfo: ({ user, source }) =>
        source.method === 'oauth' && user.emailVerified !== true ? { error: 'email_not_verified' } : undefined,
    },
    databaseHooks: {
      account: {
        create: { before: async () => ({ data: NO_TOKENS }) },
        update: { before: async () => ({ data: NO_TOKENS }) },
      },
      session: {
        create: {
          // claimEmail may remove the password while it is being checked, or right before the session is written: looked
          // at again on both sides, so whoever knew it does not get in after the account changed hands.
          before: async (session, ctx) => {
            if (BY_PASSWORD.has(ctx?.path) && !hasPassword(session.userId)) return false
            return { data: { userAgent: session.userAgent?.slice(0, AGENT_MAX) } }
          },
          after: async (session, ctx) => {
            if (BY_PASSWORD.has(ctx?.path) && !hasPassword(session.userId)) db.run('DELETE FROM "session" WHERE id = ?', [session.id])
            db.run('DELETE FROM "session" WHERE userId = ?1 AND id NOT IN (SELECT id FROM "session" WHERE userId = ?1 ORDER BY createdAt DESC, rowid DESC LIMIT ?2)', [
              session.userId,
              MAX_SESSIONS,
            ])
          },
        },
      },
    },
    // An address someone signed up for with a password but never proved is not linked to a GitHub/Google sign-in
    // with the same email (the better-auth default, kept explicit): otherwise registering someone else's address
    // first would hand over their account.
    account: { accountLinking: { enabled: true, requireLocalEmailVerified: true } },
    session: { expiresIn: 60 * 60 * 24 * 60, updateAge: 60 * 60 * 24 },
    // Traefik sets X-Real-Ip to the client it saw, replacing whatever the client sent.
    advanced: { ipAddress: { ipAddressHeaders: ['x-real-ip'] } },
    // Sign-ups need no email proof, so each one is cheap: a few per address and hour (a household shares one).
    rateLimit: { enabled: true, window: 60, max: 30, customRules: { '/sign-up/email': { window: 60 * 60, max: 5 } } },
    telemetry: { enabled: false },
  } satisfies BetterAuthOptions
}

/** Deletes a person's account: the ways into it, its sessions and all it kept. */
export function deleteAccount(db: Database, data: Pick<UserData, 'deleteAll'>, userId: string): void {
  db.transaction(() => {
    data.deleteAll(userId)
    db.run('DELETE FROM "session" WHERE userId = ?', [userId])
    db.run('DELETE FROM "account" WHERE userId = ?', [userId])
    db.run('DELETE FROM "user" WHERE id = ?', [userId])
  })()
}

/**
 * Deletes the images and boards no task has used for a week, account by account so as not to hold up anyone, and says so
 * when the room they all share is running out.
 */
export async function sweepMedia(data: UserData, media: Media): Promise<void> {
  for (const userId of media.users()) {
    media.sweep(userId, inUse(data, userId))
    await Bun.sleep(20)
  }
  const fill = media.fill()
  if (fill > 0.8) console.warn(`media: ${Math.round(fill * 100)}% of the room for images and whiteboards is taken`)
}

/** Accounts, or null when BETTER_AUTH_SECRET is not set (the server then runs as before, local-only). */
export async function openAccounts(db: Database, env: Env = process.env, media: Media = openMedia(':memory:')): Promise<Accounts | null> {
  if (!env.BETTER_AUTH_SECRET) return null
  const stored = openUserData(db)
  const data: UserData = {
    ...stored,
    markClaimed(userId) {
      // Whoever had the account before may have left images or boards of no task, which nobody would be asked about.
      media.sweep(userId, inUse(stored, userId), 0)
      stored.markClaimed(userId)
    },
  }
  const options = authOptions(db, data, env)
  // Creates (or extends) better-auth's tables on start: there is no separate migration step to run.
  const { runMigrations } = await getMigrations(options)
  await runMigrations()
  // Tokens stored by earlier versions.
  db.run('UPDATE "account" SET accessToken = NULL, refreshToken = NULL, idToken = NULL')
  unlinkOldClaims(db)
  sweep(db)
  setInterval(() => sweep(db), SWEEP_MS).unref()
  const tidy = () => void sweepMedia(data, media).catch((err: unknown) => console.error('media: could not be cleared', err))
  tidy()
  setInterval(tidy, MEDIA_SWEEP_MS).unref()
  const auth = betterAuth(options)
  return {
    origin: new URL(options.baseURL).origin,
    providers: Object.keys(options.socialProviders) as Provider[],
    handler: (req) => auth.handler(req),
    async userId(req) {
      const session = await auth.api.getSession({ headers: req.headers })
      return session?.user.id ?? null
    },
    profile: (userId) =>
      db.query<{ email: string; name: string; createdAt: string }, [string]>('SELECT email, name, createdAt FROM "user" WHERE id = ?').get(userId),
    delete(userId) {
      // First: if it failed, the account would still be there to try again.
      media.deleteAll(userId)
      deleteAccount(db, data, userId)
    },
    data,
    media,
  }
}
