import { useCallback, useEffect, useRef, useState } from 'react'
import { addBreath, addFocus, loadStats, saveStats, STATS_KEY, type Stats } from './stats'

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
    addFocus: useCallback((day: string, ms: number, sessions: number) => change((s) => addFocus(s, day, ms, sessions)), [change]),
    addBreath: useCallback((day: string, ms: number) => change((s) => addBreath(s, day, ms)), [change]),
  }
}
