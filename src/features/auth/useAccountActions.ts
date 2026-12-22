import { useState } from 'react'
import { useT } from '@/i18n'
import type { Key } from '@/i18n/translate'
import { AuthError } from './api'
import type { Provider, Session } from './useSession'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
/** Same as the server's minPasswordLength (server/accounts.ts). */
export const MIN_PASSWORD = 8

export type Mode = 'signIn' | 'signUp'

/** The message for a refused sign-in: better-auth's code, a provider's error, or the network. */
export function errorKey(code: string | null): Key {
  if (!code) return 'account.offline'
  // better-auth's API answers USER_ALREADY_EXISTS…; a provider's redirect brings ?error=account not linked.
  const c = code.toUpperCase().replace(/[\s-]+/g, '_')
  if (c.startsWith('USER_ALREADY_EXISTS')) return 'account.exists'
  if (c === 'INVALID_EMAIL_OR_PASSWORD') return 'account.wrongPassword'
  if (c === 'PASSWORD_TOO_SHORT') return 'account.shortPassword'
  if (c === 'INVALID_EMAIL') return 'account.invalidEmail'
  // A GitHub/Google sign-in whose email already has an account made with a password.
  if (c === 'ACCOUNT_NOT_LINKED') return 'account.notLinked'
  if (c === 'EMAIL_NOT_VERIFIED') return 'account.unverified'
  if (c === 'HTTP_429') return 'account.tooMany'
  return 'account.offline'
}

/** Sign-in, sign-up and sign-out with one status line: what went wrong, if anything. */
export function useAccountActions(session: Session) {
  const t = useT()
  // A GitHub/Google sign-in that came back refused says why straight away.
  const [message, setMessage] = useState<string | null>(() => {
    if (!session.returnError) return null
    const key = errorKey(session.returnError)
    return t(key === 'account.offline' ? 'account.providerFailed' : key)
  })
  const [busy, setBusy] = useState(false)

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    try {
      await action()
      setMessage(null)
    } catch (e) {
      setMessage(t(errorKey(e instanceof AuthError ? e.code : null)))
    } finally {
      setBusy(false)
    }
  }

  return {
    message,
    busy,
    /** Forgets the last message (switching between sign-in and sign-up). */
    clear: () => setMessage(null),
    submit(mode: Mode, email: string, password: string) {
      const clean = email.trim()
      if (!EMAIL_RE.test(clean)) return setMessage(t('account.invalidEmail'))
      if (mode === 'signUp' && password.length < MIN_PASSWORD) return setMessage(t('account.shortPassword'))
      if (!password) return setMessage(t('account.wrongPassword'))
      void run(() => (mode === 'signUp' ? session.signUp(clean, password) : session.signIn(clean, password)))
    },
    signInWithProvider: (provider: Provider) => void run(() => session.signInWithProvider(provider)),
    signOut: () => void run(session.signOut),
  }
}
