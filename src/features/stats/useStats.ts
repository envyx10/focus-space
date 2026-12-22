import { useCallback, useEffect, useRef, useState } from 'react'
import { addBreath, addFocus, loadStats, saveStats, STATS_KEY, type Stats } from './stats'
import { readJSON, writeJSON } from '@/shared/lib/storage'

const LAST_KEY = 'focus-space:stats-last'

/** The focus statistics of this browser. Every tab adds to what is stored, not to its own copy: another may have added since. */
export function useStats() {
  const [stats, setStats] = useState(loadStats)
  const shown = useRef(stats)

  const change = useCallback((add: (s: Stats) => Stats) => {
    const stored = loadStats()
    // Nothing stored: the browser refuses to keep it, and what is on screen is all there is.
    const next = add(Object.keys(stored).length ? stored : shown.current)
    shown.current = next
    saveStats(next)
    setStats(next)
  }, [])

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STATS_KEY) setStats((shown.current = loadStats()))
    }
    addEventListener('storage', onStorage)
    return () => removeEventListener('storage', onStorage)
  }, [])

  return {
    stats,
    /** `endedAt` tells one block from another: every tab with the timer open sees the same one end. */
    addFocus: useCallback(
      (day: string, ms: number, sessions: number, endedAt: number) => {
        // Another tab has just counted it: nothing to add, only to show.
        if (readJSON(LAST_KEY) === endedAt) return setStats((shown.current = loadStats()))
        writeJSON(LAST_KEY, endedAt)
        change((s) => addFocus(s, day, ms, sessions))
      },
      [change],
    ),
    addBreath: useCallback((day: string, ms: number) => change((s) => addBreath(s, day, ms)), [change]),
  }
}
