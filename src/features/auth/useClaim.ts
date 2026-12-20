import { useCallback, useEffect, useState } from 'react'

const URL_CLAIM = '/api/account/claim'

/**
 * `checking` until the server says whether a Google/GitHub sign-in took over an account with data put there under a
 * password nobody proved (server/accounts.ts, claimEmail). `pending`: its owner hasn't chosen yet whether to keep it.
 * `clear`: nothing to decide. The browser's tasks and prefs only sync with the account once it is `clear`, so
 * discarding that data can never take the owner's own with it.
 */
export type ClaimStatus = 'checking' | 'pending' | 'clear'

export type Claim = { status: ClaimStatus; answer(discard: boolean): Promise<void> }

export function useClaim(userId: string | null): Claim {
  const [state, setState] = useState<{ userId: string; status: ClaimStatus } | null>(null)
  const status: ClaimStatus = userId && state?.userId === userId ? state.status : 'checking'

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    fetch(URL_CLAIM)
      .then((r) => (r.ok ? (r.json() as Promise<{ pending?: unknown }>) : null))
      // Unreachable or signed out meanwhile: stay `checking`, so nothing syncs; the next load asks again.
      .then((d) => !cancelled && d && setState({ userId, status: d.pending === true ? 'pending' : 'clear' }))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [userId])

  const answer = useCallback(
    async (discard: boolean) => {
      if (!userId) return
      const res = await fetch(URL_CLAIM, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ discard }) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setState({ userId, status: 'clear' })
    },
    [userId],
  )

  return { status, answer }
}

/** The claim question for this user, and the user to sync with: none until there's nothing about its data to decide. */
export function useClaimGate<U extends { id: string }>(user: U | null): { claim: Claim; syncUser: U | null } {
  const claim = useClaim(user?.id ?? null)
  return { claim, syncUser: claim.status === 'clear' ? user : null }
}
