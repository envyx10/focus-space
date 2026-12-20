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
import type { Accounts, Provider } from './app'
import { openUserData } from './userData'

type Env = Record<string, string | undefined>

function socialProviders(env: Env) {
  const out: { github?: { clientId: string; clientSecret: string }; google?: { clientId: string; clientSecret: string } } = {}
  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) out.github = { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET }
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) out.google = { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET }
  return out
}

export function authOptions(db: Database, env: Env) {
  const baseURL = (env.BETTER_AUTH_URL || 'http://localhost:8080').replace(/\/+$/, '')
  return {
    database: db,
    secret: env.BETTER_AUTH_SECRET,
    baseURL,
    // Any OAuth failure (refused consent, expired state, an email that has a password account) comes back to the app,
    // which reads ?account=error&error=<code>, instead of better-auth's own error page.
    onAPIError: { errorURL: `${baseURL}/?account=error` },
    emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128 },
    socialProviders: socialProviders(env),
    // An address someone signed up for with a password but never proved is not linked to a GitHub/Google sign-in
    // with the same email (the better-auth default, kept explicit): otherwise registering someone else's address
    // first would hand over their account.
    account: { accountLinking: { enabled: true, requireLocalEmailVerified: true } },
    session: { expiresIn: 60 * 60 * 24 * 60, updateAge: 60 * 60 * 24 },
    // Traefik sets X-Real-Ip to the client it saw, replacing whatever the client sent.
    advanced: { ipAddress: { ipAddressHeaders: ['x-real-ip'] } },
    rateLimit: { enabled: true, window: 60, max: 30 },
    telemetry: { enabled: false },
  }
}

/** Accounts, or null when BETTER_AUTH_SECRET is not set (the server then runs as before, local-only). */
export async function openAccounts(db: Database, env: Env = process.env): Promise<Accounts | null> {
  if (!env.BETTER_AUTH_SECRET) return null
  const options = authOptions(db, env)
  // Creates (or extends) better-auth's tables on start: there is no separate migration step to run.
  const { runMigrations } = await getMigrations(options)
  await runMigrations()
  const auth = betterAuth(options)
  const data = openUserData(db)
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
