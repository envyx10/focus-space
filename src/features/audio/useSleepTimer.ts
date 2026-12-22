import { useCallback, useEffect, useState } from 'react'
import { useLatest } from '@/shared/hooks/useLatest'
import { sleepGain } from './sleep'

const TICK_MS = 1000

/**
 * Turns the sound off after a while: `gain` goes from 1 to 0 over the last seconds, then `onEnd` runs once.
 * Independent of the Pomodoro. Everything is worked out from the end time, so late ticks (a background tab, a laptop
 * that slept) never make it drift. It isn't saved: a reload cancels it.
 */
export function useSleepTimer(onEnd: () => void) {
  const [run, setRun] = useState<{ minutes: number; endsAt: number } | null>(null)
  const [now, setNow] = useState(0)
  const onEndRef = useLatest(onEnd)

  const start = useCallback((minutes: number) => {
    const t = Date.now()
    setNow(t)
    setRun({ minutes, endsAt: t + minutes * 60_000 })
  }, [])
  const cancel = useCallback(() => setRun(null), [])

  useEffect(() => {
    if (!run) return
    const tick = () => {
      const t = Date.now()
      if (t < run.endsAt) return setNow(t)
      clearInterval(id)
      setRun(null)
      onEndRef.current()
    }
    const id = setInterval(tick, TICK_MS)
    return () => clearInterval(id)
  }, [run, onEndRef])

  const remainingMs = run ? Math.max(0, run.endsAt - now) : null
  return {
    /** The chosen length, or null when the timer is off. */
    minutes: run?.minutes ?? null,
    remainingMs,
    gain: remainingMs === null ? 1 : sleepGain(remainingMs),
    start,
    cancel,
  }
}

export type SleepTimer = ReturnType<typeof useSleepTimer>
