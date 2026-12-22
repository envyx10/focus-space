import { useCallback, useEffect, useRef, useState } from 'react'
import { forgetDraft } from '@/features/tasks/hooks/useTaskDraft'
import { keepTrying } from '@/shared/lib/keepTrying'
import * as api from './api'
import { forgetAccount, onAccountDeleted } from './forgetAccount'
import { SIGN_IN_ON } from './flags'

export type Provider = api.Provider

export type Session = {
  user: { email?: string } | null
  /** This server has accounts (the self-hosted build with BETTER_AUTH_SECRET set). */
  available: boolean
  /** The OAuth providers the server has keys for. */
  providers: Provider[]
  /** Why the last GitHub/Google sign-in came back without signing in (its error code). */
  returnError: string | null
  /** Whether anyone is signed in is known (at once in a build without accounts). */
  ready: boolean
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<void>
  signInWithProvider(p: Provider): Promise<void>
  signOut(): Promise<void>
  /** Closes every session of the account. */
  signOutEverywhere(): Promise<void>
  /** Deletes the account, and what this browser alone kept of it. */
  deleteAccount(email: string): Promise<void>
}

/** Reads (and takes off the address) the error a provider's sign-in came back with. */
function takeReturnError(): string | null {
  const url = new URL(location.href)
  if (url.searchParams.get(api.OAUTH_ERROR_PARAM) !== 'error') return null
  const code = url.searchParams.get('error') || 'unknown'
  url.searchParams.delete(api.OAUTH_ERROR_PARAM)
  url.searchParams.delete('error')
  history.replaceState(history.state, '', url.pathname + url.search + url.hash)
  return code
}

/** The account of this browser, from the server's session cookie. Without accounts it stays signed out and unavailable. */
export function useSession(): Session & { user: api.AccountUser | null } {
  const [config, setConfig] = useState<api.AccountConfig>({ accounts: false, providers: [] })
  const [user, setUser] = useState<api.AccountUser | null>(null)
  const [ready, setReady] = useState(!SIGN_IN_ON)
  const [returnError] = useState(() => (SIGN_IN_ON ? takeReturnError() : null))

  // Asked again since (signing in by hand): an older, slower answer says nothing any more.
  const asked = useRef(0)
  const refresh = useCallback(async () => {
    const mine = ++asked.current
    try {
      const found = await api.fetchUser()
      if (mine === asked.current) setUser(found)
    } catch {
      // unreachable: keep whoever was signed in
    }
    setReady(true)
  }, [])

  // A 401 from the account's data: ask the server again, which signs this tab out if the session is really gone.
  useEffect(() => {
    const onEnded = () => void refresh()
    addEventListener(api.SIGNED_OUT_EVENT, onEnded)
    return () => removeEventListener(api.SIGNED_OUT_EVENT, onEnded)
  }, [refresh])

  useEffect(() => (SIGN_IN_ON ? onAccountDeleted(() => void refresh()) : undefined), [refresh])

  // Opened offline, or while the server restarts: who is signed in is found out as soon as it answers.
  useEffect(() => {
    if (!SIGN_IN_ON) return
    return keepTrying(async () => {
      const found = await api.fetchConfig()
      setConfig(found)
      if (found.accounts) {
        const mine = ++asked.current
        const who = await api.fetchUser()
        if (mine === asked.current) setUser(who)
      }
      setReady(true)
    })
  }, [])

  const signIn = useCallback(
    async (email: string, password: string) => {
      await api.signIn(email, password)
      await refresh()
    },
    [refresh],
  )

  const signUp = useCallback(
    async (email: string, password: string) => {
      await api.signUp(email, password)
      await refresh()
    },
    [refresh],
  )

  const signOut = useCallback(async () => {
    await api.signOut()
    forgetDraft()
    setUser(null)
  }, [])

  const signOutEverywhere = useCallback(async () => {
    await api.signOutEverywhere()
    forgetDraft()
    setUser(null)
  }, [])
  const userId = user?.id
  const deleteAccount = useCallback(
    async (email: string) => {
      await api.deleteAccount(email)
      if (userId) await forgetAccount(userId)
      setUser(null)
    },
    [userId],
  )

  return {
    user,
    available: config.accounts,
    providers: config.providers,
    returnError,
    ready,
    signIn,
    signUp,
    signInWithProvider: api.signInWithProvider,
    signOut,
    signOutEverywhere,
    deleteAccount,
  }
}

export type AuthSession = ReturnType<typeof useSession>
