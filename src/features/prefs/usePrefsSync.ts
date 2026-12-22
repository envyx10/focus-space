import { useEffect, useRef, useState } from 'react'
import { sessionEnded } from '@/features/auth/api'
import { freeName } from '@/features/audio/mixLink'
import { useLatest } from '@/shared/hooks/useLatest'
import { isRecord, readJSON, writeJSON } from '@/shared/lib/storage'
import { accountPrefs, DEFAULT_PREFS, MAX_SCENES, mergeScenes, parsePrefs, type Prefs, type Scene } from './prefs'

const URL_PREFS = '/api/account/prefs'
/** The last account this browser's prefs were folded into: after that first time, the account's prefs win as they are. */
export const PREFS_SYNCED_KEY = 'focus-space:prefs-synced'
/** The account whose last change here hasn't reached it: at the next load this browser's prefs win. */
export const PREFS_UNSENT_KEY = 'focus-space:prefs-unsent'
/** Sliders write prefs on every step: the account gets them once they settle. */
const DEBOUNCE_MS = 1000

const headers = (userId: string) => ({ 'content-type': 'application/json', 'x-account': userId })
const put = async (userId: string, body: string, keepalive = false) => {
  writeJSON(PREFS_UNSENT_KEY, userId)
  const r = await fetch(URL_PREFS, { method: 'PUT', headers: headers(userId), body, keepalive })
  if (r.status === 401 || r.status === 409) sessionEnded()
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  localStorage.removeItem(PREFS_UNSENT_KEY)
}

/**
 * Keeps a signed-in account's prefs (settings and saved mixes) in step with this browser.
 *
 * On the first sign-in in this browser: an account with no prefs yet takes this browser's. An account that has them
 * wins, except that this browser's saved mixes it lacks are added, so none is lost. Later loads take the account's
 * as they are (a mix deleted on another device stays deleted), plus any mix saved here while they were on their way,
 * like the one of a shared link. Every change is uploaded. The live sound (volumes,
 * variants, mute) is never part of it: see DEVICE_ONLY.
 */
export function usePrefsSync(userId: string | null, prefs: Prefs, adopt: (p: Prefs) => void): void {
  const prefsRef = useLatest(prefs)
  const adoptRef = useLatest(adopt)
  // The user whose prefs have been reconciled: uploads start only then, so the first one can't overwrite the account.
  const [readyFor, setReadyFor] = useState<string | null>(null)
  const sent = useRef<string | null>(null)
  // The mixes here when the page loaded, or last reconciled. Any other was saved while the session or the account's
  // prefs were on their way: the account can't know it yet.
  const known = useRef(prefs.scenes)
  // The account signed in so far: when it signs out, its settings, mixes and link leave this browser (it may be shared).
  const lastUser = useRef<string | null>(null)

  useEffect(() => {
    if (userId) {
      lastUser.current = userId
      return
    }
    if (lastUser.current === null) return
    lastUser.current = null
    localStorage.removeItem(PREFS_SYNCED_KEY)
    localStorage.removeItem(PREFS_UNSENT_KEY)
    known.current = DEFAULT_PREFS.scenes
    adoptRef.current(DEFAULT_PREFS)
  }, [userId, adoptRef])

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    ;(async () => {
      const res = await fetch(URL_PREFS, { headers: headers(userId) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const { prefs: stored } = (await res.json()) as { prefs?: unknown }
      if (cancelled) return
      const local = prefsRef.current
      const isNew = (s: Scene) => !known.current.includes(s)
      const first = readJSON(PREFS_SYNCED_KEY) !== userId
      let next = local
      let changed = true
      if (isRecord(stored)) {
        const account = parsePrefs(stored)
        // The last change made here never got there: it goes up now, with the mixes added on other devices.
        if (!first && readJSON(PREFS_UNSENT_KEY) === userId) {
          next = { ...local, scenes: mergeScenes(local.scenes, account.scenes) }
          if (next.scenes.length !== local.scenes.length) adoptRef.current(next)
          known.current = next.scenes
          const body = JSON.stringify(accountPrefs(next))
          await put(userId, body)
          sent.current = body
          if (!cancelled) setReadyFor(userId)
          return
        }
        let scenes = first ? mergeScenes(account.scenes, local.scenes.filter((s) => !isNew(s))) : account.scenes
        for (const s of local.scenes.filter(isNew)) {
          if (scenes.length < MAX_SCENES) scenes = [...scenes, { ...s, name: freeName(s.name, scenes) }]
        }
        next = { ...account, scenes }
        changed = next.scenes.length !== account.scenes.length
        adoptRef.current(next)
      }
      known.current = next.scenes
      const body = JSON.stringify(accountPrefs(next))
      // Upload only what the account doesn't hold yet: its first prefs, or the mixes this browser added to it.
      if (changed) {
        // Not in step until this arrives: if it doesn't, the next load merges again instead of dropping the new mixes.
        localStorage.removeItem(PREFS_SYNCED_KEY)
        await put(userId, body)
      }
      writeJSON(PREFS_SYNCED_KEY, userId)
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

  // Another device may have changed them: read again when this tab comes back to the front with nothing of its own to send.
  const bodyRef = useLatest(body)
  useEffect(() => {
    if (!ready) return
    const onVisible = async () => {
      const mine = bodyRef.current
      if (document.visibilityState !== 'visible' || mine !== sent.current) return
      const res = await fetch(URL_PREFS, { headers: headers(userId) })
      const { prefs: stored } = (res.ok ? await res.json() : {}) as { prefs?: unknown }
      if (!isRecord(stored) || bodyRef.current !== mine || sent.current !== mine) return
      const next = parsePrefs(stored)
      const theirs = JSON.stringify(accountPrefs(next))
      if (theirs === mine) return
      sent.current = theirs
      known.current = next.scenes
      adoptRef.current(next)
    }
    const listen = () => void onVisible().catch(() => {})
    document.addEventListener('visibilitychange', listen)
    return () => document.removeEventListener('visibilitychange', listen)
  }, [ready, userId, bodyRef, adoptRef])

  useEffect(() => {
    if (!ready || body === sent.current) return
    writeJSON(PREFS_UNSENT_KEY, userId)
    const send = (keepalive = false) => {
      sent.current = body
      put(userId, body, keepalive).catch(() => {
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
  }, [ready, userId, body])
}
