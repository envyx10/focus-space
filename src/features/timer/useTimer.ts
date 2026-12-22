import { useCallback, useEffect, useRef, useState } from 'react'
import { useT } from '@/i18n'
import { useLatest } from '@/shared/hooks/useLatest'
import { tick } from '@/shared/lib/tick'
import { chime, notifyPhase, primeChime, type Chime } from './alerts'
import { phaseLabel } from './labels'
import { advance, extend, initialState, pause, remaining, reset, skip, start, withConfig, type TimerConfig, type TimerMode, type TimerState } from './timer'
import { loadTimerStore, saveTimerStore, todayKey } from './timerStore'

const MIN = 60_000
const EXTEND_MS = 5 * MIN

export type TimerStatus = 'running' | 'paused' | 'waiting' | 'idle'

type Options = {
  chimeVolume: number
  chimeSound: Chime
  notify: boolean
  /** Focus time completed (Pomodoro work blocks, free sessions), for the stats. */
  onFocus?: (focusedMs: number, sessions: number, day: string, endedAt: number) => void
}

export function useTimer({ chimeVolume, chimeSound, notify, onFocus }: Options) {
  const t = useT()
  const tRef = useLatest(t)
  const [store, setStore] = useState(() => loadTimerStore(todayKey()))
  const [state, setState] = useState<TimerState>(() => store.timer ?? initialState('pomodoro', store.freeMinutes * MIN, store.config))
  const [now, setNow] = useState(() => Date.now())
  // A phase ended and the next waits for the user (auto-start off).
  const [awaiting, setAwaiting] = useState(false)
  const stateRef = useLatest(state)
  // The first look at a timer that was running when the app was closed.
  const closed = useRef(state.endsAt !== null)
  const opts = useLatest({ chimeVolume, chimeSound, notify, onFocus })

  useEffect(() => saveTimerStore({ ...store, timer: state }), [store, state])

  useEffect(() => {
    if (state.endsAt === null) return
    return tick(() => {
      const t = Date.now()
      setNow(t)
      const s = stateRef.current
      const r = advance(s, t, closed.current)
      closed.current = false
      if (r.phasesEnded === 0) return
      const o = opts.current
      chime(o.chimeVolume, o.chimeSound)
      if (o.notify) {
        const tt = tRef.current
        notifyPhase(
          tt('alert.ended', { phase: phaseLabel(tt, r.state.mode, s.phase) }),
          r.state.mode === 'free' ? tt('alert.sessionDone') : tt('alert.next', { phase: phaseLabel(tt, r.state.mode, r.state.phase) }),
        )
      }
      const day = todayKey(new Date(r.focusedAt ?? t))
      if (r.focusedMs > 0 || r.focusSessions > 0) o.onFocus?.(r.focusedMs, r.focusSessions, day, r.focusedAt ?? t)
      const worked = r.state.completedWork - s.completedWork
      if (worked > 0 && day === todayKey()) setStore((st) => ({ ...st, day: todayKey(), completedWork: (st.day === todayKey() ? st.completedWork : 0) + worked }))
      setAwaiting(r.state.endsAt === null)
      stateRef.current = r.state
      setState(r.state)
    }, 250)
  }, [opts, state.endsAt, stateRef, tRef])

  const startT = useCallback(() => {
    const t = Date.now()
    setNow(t)
    setAwaiting(false)
    primeChime()
    // A tab left open overnight: the first start of the day counts sessions from 01 again.
    setStore((st) => (st.day === todayKey() ? st : { ...st, day: todayKey(), completedWork: 0 }))
    setState((s) => start(s, t))
  }, [])
  const pauseT = useCallback(() => setState((s) => pause(s, Date.now())), [])
  const resetT = useCallback(() => {
    setAwaiting(false)
    setState((s) => reset(s))
  }, [])
  const skipT = useCallback(() => {
    const t = Date.now()
    setNow(t)
    setAwaiting(false)
    setState((s) => skip(s, t))
  }, [])
  const extendT = useCallback(() => {
    setAwaiting(false)
    setState((s) => extend(s, EXTEND_MS))
  }, [])
  const setMode = useCallback(
    (m: TimerMode) => {
      setAwaiting(false)
      setState((s) => (s.mode === m ? s : initialState(m, store.freeMinutes * MIN, store.config)))
    },
    [store.freeMinutes, store.config],
  )
  const setFreeMinutes = useCallback((min: number) => {
    setStore((st) => ({ ...st, freeMinutes: min }))
    setState((s) => {
      const untouched = s.endsAt === null && (s.pausedRemainingMs === s.durationMs || s.pausedRemainingMs === 0)
      // One under way, running or paused, keeps its time; the new length is for the next.
      return s.mode === 'free' && untouched ? initialState('free', min * MIN, s.cfg) : { ...s, freeMs: min * MIN }
    })
  }, [])
  const setConfig = useCallback((config: TimerConfig) => {
    setStore((st) => ({ ...st, config }))
    setState((s) => withConfig(s, config))
  }, [])

  const running = state.endsAt !== null
  const status: TimerStatus = running ? 'running' : awaiting ? 'waiting' : state.pausedRemainingMs < state.durationMs ? 'paused' : 'idle'

  // A Pomodoro break that is on (running or paused): when the breathing invite shows.
  const inBreak = state.mode === 'pomodoro' && state.phase !== 'work' && (status === 'running' || status === 'paused')

  return {
    state,
    remainingMs: remaining(state, now),
    running,
    status,
    inBreak,
    awaiting,
    config: store.config,
    freeMinutes: store.freeMinutes,
    sessionNumber: store.completedWork + 1,
    start: startT,
    pause: pauseT,
    reset: resetT,
    skip: skipT,
    extend: extendT,
    setMode,
    setFreeMinutes,
    setConfig,
  }
}

export type Timer = ReturnType<typeof useTimer>
