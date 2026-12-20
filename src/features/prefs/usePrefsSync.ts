import { useEffect, useRef, useState } from 'react'
import { useLatest } from '@/shared/hooks/useLatest'
import { isRecord } from '@/shared/lib/storage'
import { accountPrefs, mergeScenes, parsePrefs, type Prefs } from './prefs'

const URL_PREFS = '/api/account/prefs'
/** Sliders write prefs on every step: the account gets them once they settle. */
const DEBOUNCE_MS = 1000

const put = (body: string, keepalive = false) =>
  fetch(URL_PREFS, { method: 'PUT', headers: { 'content-type': 'application/json' }, body, keepalive }).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
  })

/**
 * Keeps a signed-in account's prefs (settings and saved mixes) in step with this browser.
 *
 * On sign-in: an account with no prefs yet takes this browser's. An account that has them wins, except that this
 * browser's saved mixes it lacks are added, so none is lost. After that every change is uploaded. The live sound
 * (volumes, variants, mute) is never part of it: see DEVICE_ONLY.
 */
export function usePrefsSync(userId: string | null, prefs: Prefs, adopt: (p: Prefs) => void): void {
  const prefsRef = useLatest(prefs)
  const adoptRef = useLatest(adopt)
  // The user whose prefs have been reconciled: uploads start only then, so the first one can't overwrite the account.
  const [readyFor, setReadyFor] = useState<string | null>(null)
  const sent = useRef<string | null>(null)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    ;(async () => {
      const res = await fetch(URL_PREFS)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const { prefs: stored } = (await res.json()) as { prefs?: unknown }
      if (cancelled) return
      const local = prefsRef.current
      let next = local
      if (isRecord(stored)) {
        const account = parsePrefs(stored)
        next = { ...account, scenes: mergeScenes(account.scenes, local.scenes) }
        adoptRef.current(next)
      }
      const body = JSON.stringify(accountPrefs(next))
      await put(body)
      sent.current = body
      if (!cancelled) setReadyFor(userId)
    })().catch(() => {
      // unreachable: this browser keeps its prefs, and the next load tries again
    })
    return () => {
      cancelled = true
      sent.current = null
      setReadyFor(null)
    }
  }, [userId, prefsRef, adoptRef])

  const body = JSON.stringify(accountPrefs(prefs))
  const ready = userId !== null && readyFor === userId

  useEffect(() => {
    if (!ready || body === sent.current) return
    const send = (keepalive = false) => {
      sent.current = body
      put(body, keepalive).catch(() => {
        sent.current = null
      })
    }
    const timer = setTimeout(send, DEBOUNCE_MS)
    // Closing the tab inside the debounce still saves the last change.
    const onHide = () => {
      clearTimeout(timer)
      send(true)
    }
    addEventListener('pagehide', onHide)
    return () => {
      clearTimeout(timer)
      removeEventListener('pagehide', onHide)
    }
  }, [ready, body])
}
