import { useCallback, useEffect, useRef, useState } from 'react'
import { startBreathTone } from '@/features/audio/breathTone'
import { useLatest } from '@/shared/hooks/useLatest'
import { breathAt, breathing, ease, sessionMs, type Breath, type Technique } from './breath'

/** Breathing time reaches the statistics in pieces, so closing the tab loses seconds, not the session. */
const FLUSH_MS = 15_000
/** The longest gap between two ticks that still counts: browsers wake a hidden tab once a minute; more is a sleep. */
const MAX_GAP_MS = 61_000
/** After the last breath the sphere slowly fills to its resting size and stays there. */
const SETTLE_MS = 4000
const REST_SIZE = 0.3

/** The sphere while a voice guides: a slow, neutral swell (12 s) that asks for no particular pace. */
const SWELL_MS = 12000
const swell = (ms: number) => 0.3 + 0.35 * (0.5 - Math.cos((2 * Math.PI * ms) / SWELL_MS) / 2)

type Options = {
  technique: Technique
  /** 0: no end of its own. */
  minutes: number
  /** A recorded voice guides: the pacer waits, and starts over when the voice is left. */
  voiced: boolean
  voicePlaying: boolean
  /** The break is over. */
  ended: boolean
  /** The sound guide is on and may be heard. */
  sound: boolean
  /** The guide is on screen: not in a hidden tab, nor under another view of the phone shell. */
  onScreen: () => boolean
  audio: () => AudioContext | null
  onDuck: (on: boolean) => void
  /** Breathing time to add to the statistics. */
  onTime: (ms: number) => void
  /** A new phase began. */
  onStep: () => void
}

export type BreathRun = { breath: Breath; /** Time breathed. */ ms: number; done: boolean; sphere: boolean }

const same = (a: BreathRun, b: BreathRun) => a.done && b.done && a.ms === b.ms && a.sphere === b.sphere

/** The guide's clock: what to breathe now, when the session ends, and what follows it (sphere, tone, statistics). */
export function useBreathSession(o: Options): BreathRun & { again: () => void } {
  const { technique, minutes, voiced, ended } = o
  const latest = useLatest(o)
  const t0 = useRef(0)
  const [round, setRound] = useState(0)
  const [run, setRun] = useState<BreathRun>(() => ({ breath: breathAt(0, technique), ms: 0, done: false, sphere: breathing.sphere }))

  useEffect(() => {
    if (ended) return
    const begin = performance.now()
    t0.current = begin
    const total = voiced ? Infinity : sessionMs(technique, minutes)
    let last = begin
    let pending = 0
    let step = 0
    const flush = () => {
      if (pending > 0) latest.current.onTime(pending)
      pending = 0
    }
    const tick = (at: number) => {
      const now = Math.max(at, last)
      const ms = Math.min(now - begin, total)
      const { voicePlaying, sound, onScreen } = latest.current
      // With no length of its own (free, or a break that may be paused), left open where nobody looks is not breathing,
      // unless it is followed by ear.
      const counts = voiced ? voicePlaying : minutes > 0 || sound || onScreen()
      if (counts) pending += Math.max(0, Math.min(now - last, MAX_GAP_MS, begin + total - last))
      last = now
      const done = ms >= total
      if (done || pending >= FLUSH_MS) flush()
      // A voice sets its own pace: no breath is counted under it.
      const breath = breathAt(voiced ? 0 : ms, technique)
      if (breath.step !== step && !voiced && !done) latest.current.onStep()
      step = breath.step
      breathing.size = voiced ? swell(ms) : done ? REST_SIZE * ease(Math.min(1, (now - begin - total) / SETTLE_MS)) : breath.size
      // The sphere is re-read every frame: calm mode can take it away (or bring it back) while the guide is open.
      const next = { breath, ms, done, sphere: breathing.sphere }
      setRun((cur) => (same(cur, next) ? cur : next))
    }
    let raf = 0
    const frame = (now: number) => {
      tick(now)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    // A hidden tab draws no frames: the session still has to end on time.
    const timer = setInterval(() => tick(performance.now()), 1000)
    return () => {
      cancelAnimationFrame(raf)
      clearInterval(timer)
      flush()
      breathing.size = null
    }
  }, [technique, minutes, voiced, ended, round, latest])

  // After the clock's effect, which sets t0: both start from the same instant.
  const audible = o.sound && !voiced && !ended && !run.done
  useEffect(() => {
    if (!audible) return
    const ctx = latest.current.audio()
    if (!ctx) return
    const stop = startBreathTone(ctx, technique, t0.current, sessionMs(technique, minutes))
    return stop
  }, [audible, technique, minutes, round, latest])

  // The rest of the sound steps back for as long as the guide can be heard.
  useEffect(() => {
    if (!audible) return
    const { onDuck } = latest.current
    onDuck(true)
    return () => onDuck(false)
  }, [audible, latest])

  const again = useCallback(() => {
    setRun((r) => ({ ...r, breath: breathAt(0, technique), ms: 0, done: false }))
    setRound((n) => n + 1)
  }, [technique])

  return { ...run, again }
}
