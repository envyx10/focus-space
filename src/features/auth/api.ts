import { APP_PATH } from '@/shared/lib/appPath'

/**
 * The account endpoints of the self-hosted server (server/app.ts, better-auth under /api/auth/). Plain fetch: the
 * session is an HttpOnly cookie on this origin, so there is no token to keep here.
 */
export type Provider = 'google' | 'github'
export type AccountUser = { id: string; email: string }
export type AccountConfig = { accounts: boolean; providers: Provider[] }

/** A refused sign-in or sign-up, with better-auth's error code (USER_ALREADY_EXISTS, INVALID_EMAIL_OR_PASSWORD…). */
export class AuthError extends Error {
  code: string
  constructor(code: string) {
    super(code)
    this.name = 'AuthError'
    this.code = code
  }
}

/** Fired when the server answers 401 to a signed-in tab: the session ended (signed out in another tab, or expired). */
export const SIGNED_OUT_EVENT = 'focus-space:signed-out'
export const sessionEnded = (): void => void dispatchEvent(new Event(SIGNED_OUT_EVENT))

const OFF: AccountConfig = { accounts: false, providers: [] }

async function send(path: string, body: unknown): Promise<unknown> {
  const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const code = data && typeof data === 'object' && 'code' in data && typeof data.code === 'string' ? data.code : `HTTP_${res.status}`
    throw new AuthError(code)
  }
  return data
}

const PROVIDERS: readonly Provider[] = ['google', 'github']

/** Whether this server has accounts, and which providers. Throws when it can't be reached, which is not the same as "none". */
export async function fetchConfig(): Promise<AccountConfig> {
  const res = await fetch('/api/account/config')
  if (res.status >= 500) throw new Error(`HTTP ${res.status}`)
  // No server behind the page answers with a 404, or with the page itself.
  const data = (res.ok ? await res.json().catch(() => null) : null) as Partial<AccountConfig> | null
  if (data?.accounts !== true) return OFF
  return { accounts: true, providers: PROVIDERS.filter((p) => data.providers?.includes(p)) }
}

/** The signed-in user, or null. Throws when the server can't be reached (so a network blip doesn't sign anyone out). */
export async function fetchUser(): Promise<AccountUser | null> {
  const res = await fetch('/api/auth/get-session')
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = (await res.json()) as { user?: { id?: unknown; email?: unknown } } | null
  const u = data?.user
  return u && typeof u.id === 'string' && typeof u.email === 'string' ? { id: u.id, email: u.email } : null
}

export async function signIn(email: string, password: string): Promise<void> {
  await send('/api/auth/sign-in/email', { email, password, rememberMe: true })
}

export async function signUp(email: string, password: string): Promise<void> {
  await send('/api/auth/sign-up/email', { email, password, name: email.split('@')[0] })
}

/** Where the provider sends the browser back to; a failure comes back as ?account=error&error=<code>. */
export const OAUTH_ERROR_PARAM = 'account'

/** Leaves for the provider's consent page. */
export async function signInWithProvider(provider: Provider): Promise<void> {
  const home = location.origin + APP_PATH
  const data = (await send('/api/auth/sign-in/social', {
    provider,
    callbackURL: home,
    // A refusal comes back to the sign-in page, which says why.
    errorCallbackURL: `${location.origin}/login?${OAUTH_ERROR_PARAM}=error`,
  })) as { url?: unknown } | null
  if (typeof data?.url !== 'string') throw new AuthError('NO_REDIRECT')
  location.assign(data.url)
}

/** Whether the account has a password: one made with Google or GitHub doesn't. */
export async function hasPassword(): Promise<boolean> {
  const res = await fetch('/api/auth/list-accounts')
  if (!res.ok) throw new AuthError(`HTTP_${res.status}`)
  const list: unknown = await res.json()
  return Array.isArray(list) && list.some((a: { providerId?: unknown }) => a.providerId === 'credential')
}

/** Changes the password and closes every other session. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await send('/api/auth/change-password', { currentPassword, newPassword, revokeOtherSessions: true })
}

/** Closes every session of the account, this one included. */
export async function signOutEverywhere(): Promise<void> {
  await send('/api/auth/revoke-sessions', {})
}

/** Deletes the account and all it keeps; its own address confirms it. */
export async function deleteAccount(email: string): Promise<void> {
  const res = await fetch('/api/account/me', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) })
  // 401: it was already gone, and it is the answer to the first try that got lost.
  if (!res.ok && res.status !== 401) throw new AuthError(`HTTP_${res.status}`)
}

export async function signOut(): Promise<void> {
  await send('/api/auth/sign-out', {})
}
