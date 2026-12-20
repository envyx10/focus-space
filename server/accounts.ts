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
import { betterAuth } from 'better-auth'
import { getMigrations } from 'better-auth/db/migration'
import { github, google, type GithubOptions, type GoogleOptions } from 'better-auth/social-providers'
import type { Accounts, Provider } from './app'
import { openUserData, type UserData } from './userData'

type Env = Record<string, string | undefined>

/**
 * A provider has just proved that someone owns `email`. Password sign-ups prove nothing (no email is sent), so an
 * account made with a password under that address may belong to anyone: it is handed to the owner. Its password and
 * sessions go (whoever set them loses it) and the address becomes verified, so better-auth then links the provider
 * to it and its owner finds its tasks and settings there.
 */
export function claimEmail(db: Database, email: string, data: Pick<UserData, 'markClaimed'>): void {
  const user = db
    .query<{ id: string }, [string]>('SELECT id FROM "user" WHERE lower(email) = ? AND emailVerified = 0')
    .get(email.toLowerCase())
  if (!user) return
  db.transaction(() => {
    db.run(`DELETE FROM "account" WHERE userId = ? AND providerId = 'credential'`, [user.id])
    db.run('DELETE FROM "session" WHERE userId = ?', [user.id])
    db.run('UPDATE "user" SET emailVerified = 1 WHERE id = ?', [user.id])
    // Whoever set the password may have put tasks, mixes or a link there: the owner decides whether to keep them.
    data.markClaimed(user.id)
  })()
}

/** The provider's user info as it came, after claimEmail for the address it says it verified. */
function claimed<T extends { user: { email?: string | null; emailVerified: boolean } } | null>(db: Database, data: UserData, info: T): T {
  if (info?.user.email && info.user.emailVerified) claimEmail(db, info.user.email, data)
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

export function authOptions(db: Database, env: Env, data: UserData) {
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
  }
}

/** Accounts, or null when BETTER_AUTH_SECRET is not set (the server then runs as before, local-only). */
export async function openAccounts(db: Database, env: Env = process.env): Promise<Accounts | null> {
  if (!env.BETTER_AUTH_SECRET) return null
  const data = openUserData(db)
  const options = authOptions(db, env, data)
  // Creates (or extends) better-auth's tables on start: there is no separate migration step to run.
  const { runMigrations } = await getMigrations(options)
  await runMigrations()
  const auth = betterAuth(options)
  return {
    origin: new URL(options.baseURL).origin,
    providers: Object.keys(options.socialProviders) as Provider[],
    handler: (req) => auth.handler(req),
    async userId(req) {
      const session = await auth.api.getSession({ headers: req.headers })
      return session?.user.id ?? null
    },
    data,
  }
}
