import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { sessionEnded } from '@/features/auth/api'
import { freeName } from '@/features/audio/mixLink'
import { useLatest } from '@/shared/hooks/useLatest'
import { keepTrying } from '@/shared/lib/keepTrying'
import { isRecord, readJSON, writeJSON } from '@/shared/lib/storage'
import { accountPrefs, DEFAULT_PREFS, MAX_SCENES, mergePrefs, mergeScenes, parsePrefs, type Prefs, type Scene } from './prefs'

const URL_PREFS = '/api/account/prefs'
/** The last account this browser's prefs were folded into: after that first time, the account's prefs win as they are. */
export const PREFS_SYNCED_KEY = 'focus-space:prefs-synced'
/**
 * A change made here that may not have reached its account: whose, and the prefs the account may hold if it didn't (the
 * last known, and one still on its way). At the next load it goes up if the account does hold one of those; if it holds
 * others, it did arrive or another device wrote later: those win, and only the mixes made here since are added.
 */
export const PREFS_UNSENT_KEY = 'focus-space:prefs-unsent'
/** What the account held when this browser last heard, to know what a change made out of its reach was made over. */
export const PREFS_HELD_KEY = 'focus-space:prefs-held'
/** Sliders write prefs on every step: the account gets them once they settle. */
const DEBOUNCE_MS = 1000

const headers = (userId: string) => ({ 'content-type': 'application/json', 'x-account': userId })
const put = async (userId: string, body: string, over: (string | null)[], keepalive = false) => {
  writeJSON(PREFS_UNSENT_KEY, { userId, over })
  const r = await fetch(URL_PREFS, { method: 'PUT', headers: headers(userId), body, keepalive })
  if (r.status === 401 || r.status === 409) sessionEnded()
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  // Signed out while it was on its way, and maybe someone else in: the mark there now is not this one.
  const mark = readJSON(PREFS_UNSENT_KEY)
  if (isRecord(mark) && mark.userId === userId) localStorage.removeItem(PREFS_UNSENT_KEY)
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
export function usePrefsSync(userId: string | null, prefs: Prefs, adopt: (p: Prefs) => void, fromTab?: RefObject<string | null>): void {
  const prefsRef = useLatest(prefs)
  const adoptRef = useLatest(adopt)
  // The user whose prefs have been reconciled: uploads start only then, so the first one can't overwrite the account.
  const [readyFor, setReadyFor] = useState<string | null>(null)
  const sent = useRef<string | null>(null)
  // What the account held when last heard of, for when a send failed and `sent` says nothing.
  const held = useRef<string | null>(null)
  const nowHolds = useCallback((body: string) => {
    held.current = body
    writeJSON(PREFS_HELD_KEY, body)
  }, [])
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
    localStorage.removeItem(PREFS_HELD_KEY)
    known.current = DEFAULT_PREFS.scenes
    adoptRef.current(DEFAULT_PREFS)
  }, [userId, adoptRef])

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    const stop = keepTrying(async () => {
      const res = await fetch(URL_PREFS, { headers: headers(userId) })
      if (res.status === 401 || res.status === 409) sessionEnded()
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
        const now = JSON.stringify(accountPrefs(account))
        const unsent = readJSON(PREFS_UNSENT_KEY)
        const over = isRecord(unsent) && unsent.userId === userId && Array.isArray(unsent.over) ? unsent.over.filter((x): x is string => typeof x === 'string') : []
        if (!first && isRecord(unsent) && unsent.userId === userId && over.includes(now)) {
          // Nobody else has written since, so this browser's are the latest, a mix deleted here included.
          next = local
          known.current = next.scenes
          const body = JSON.stringify(accountPrefs(next))
          await put(userId, body, [now])
          if (cancelled) return // signed out meanwhile: nothing of the account is written down here any more
          sent.current = body
          nowHolds(body)
          if (!cancelled) setReadyFor(userId)
          return
        }
        let scenes = first ? mergeScenes(account.scenes, local.scenes.filter((s) => !isNew(s))) : account.scenes
        // Mixes made here that never got there.
        const before = new Set(over.flatMap((b) => parsePrefs(JSON.parse(b)).scenes.map((s) => s.name)))
        const lost = over.length && !first ? local.scenes.filter((s) => !before.has(s.name) && !isNew(s) && !scenes.some((x) => x.name === s.name)) : []
        scenes = [...scenes, ...lost].slice(0, MAX_SCENES)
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
        await put(userId, body, [isRecord(stored) ? JSON.stringify(accountPrefs(parsePrefs(stored))) : null])
        if (cancelled) return
      }
      localStorage.removeItem(PREFS_UNSENT_KEY)
      writeJSON(PREFS_SYNCED_KEY, userId)
      sent.current = body
      nowHolds(body)
      if (!cancelled) setReadyFor(userId)
    })
    return () => {
      cancelled = true
      stop()
      sent.current = null
      setReadyFor(null)
    }
  }, [userId, prefsRef, adoptRef, nowHolds])

  const body = JSON.stringify(accountPrefs(prefs))
  const ready = userId !== null && readyFor === userId

  // Another device may have changed them: read again when this tab comes back to the front with nothing of its own to send.
  const bodyRef = useLatest(body)
  useEffect(() => {
    if (!ready) return
    const onVisible = async () => {
      const mine = bodyRef.current
      // Another tab may have a change on its way: what the account says now would undo it.
      if (document.visibilityState !== 'visible' || mine !== sent.current || readJSON(PREFS_UNSENT_KEY) !== null) return
      const res = await fetch(URL_PREFS, { headers: headers(userId) })
      const { prefs: stored } = (res.ok ? await res.json() : {}) as { prefs?: unknown }
      if (!isRecord(stored) || bodyRef.current !== mine || sent.current !== mine) return
      const next = parsePrefs(stored)
      const theirs = JSON.stringify(accountPrefs(next))
      if (theirs === mine) return
      sent.current = theirs
      nowHolds(theirs)
      known.current = next.scenes
      adoptRef.current(next)
    }
    const listen = () => void onVisible().catch(() => {})
    document.addEventListener('visibilitychange', listen)
    return () => document.removeEventListener('visibilitychange', listen)
  }, [ready, userId, bodyRef, adoptRef, nowHolds])

  // Changed before the account could be reached (opened offline): noted now, or the account's would win when it is.
  useEffect(() => {
    if (ready) return
    const user = readJSON(PREFS_SYNCED_KEY)
    const last = readJSON(PREFS_HELD_KEY)
    if (typeof user !== 'string' || typeof last !== 'string' || body === last || readJSON(PREFS_UNSENT_KEY) !== null) return
    writeJSON(PREFS_UNSENT_KEY, { userId: user, over: [last] })
  }, [ready, body])

  useEffect(() => {
    if (!ready) return
    if (body === sent.current) {
      // Changed and changed back before it was sent: nothing is waiting any more.
      localStorage.removeItem(PREFS_UNSENT_KEY)
      return
    }
    // Taken in from another tab: it is that tab's to send.
    if (body === fromTab?.current) {
      sent.current = body
      return
    }
    const over = [...new Set([held.current, sent.current])]
    writeJSON(PREFS_UNSENT_KEY, { userId, over })
    let done = false
    let stop = () => {}
    const upload = async (keepalive = false) => {
      sent.current = body
      try {
        await put(userId, body, over, keepalive)
      } catch (e) {
        sent.current = null
        throw e
      }
      // Also when it was changed again meanwhile: that change is made over this one. Not once signed out.
      if (lastUser.current === userId) nowHolds(body)
    }
    const send = async () => {
      // Another device may have changed the account since this browser last looked: its changes stay, this one on top.
      const res = await fetch(URL_PREFS, { headers: headers(userId) })
      if (res.status === 401 || res.status === 409) sessionEnded()
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const { prefs: stored } = (await res.json()) as { prefs?: unknown }
      // Closed, or changed again here meanwhile: that one is the one to send.
      if (done || bodyRef.current !== body) return
      const theirs = isRecord(stored) ? JSON.stringify(accountPrefs(parsePrefs(stored))) : null
      // What any tab here last heard: this one may have taken in changes that another one sent.
      const heard = readJSON(PREFS_HELD_KEY)
      const base = typeof heard === 'string' ? heard : held.current
      if (theirs === null || base === null || theirs === base || theirs === body) return upload()
      const next = mergePrefs(parsePrefs(JSON.parse(base)), parsePrefs(JSON.parse(body)), parsePrefs(stored))
      nowHolds(theirs)
      if (JSON.stringify(accountPrefs(next)) === body) return upload()
      // Shown here first; being a change over what the account holds now, it is sent like any other.
      sent.current = theirs
      known.current = next.scenes
      adoptRef.current(next)
    }
    const timer = setTimeout(() => (stop = keepTrying(send)), DEBOUNCE_MS)
    const finish = () => {
      done = true
      clearTimeout(timer)
      stop()
    }
    // Closing the tab inside the debounce still saves the last change.
    const onHide = () => {
      if (done || sent.current === body) return
      finish()
      void upload(true).catch(() => {})
    }
    addEventListener('pagehide', onHide)
    return () => {
      finish()
      removeEventListener('pagehide', onHide)
    }
  }, [ready, userId, body, fromTab, bodyRef, adoptRef, nowHolds])
}
