import { breathAt, cycleMs, PATTERNS, type Technique } from '@/features/break/breath'

/** Phases are handed to the audio clock this far ahead: a background tab may wake us only once a minute. */
const AHEAD_MS = 90_000
const TICK_MS = 1000
/** The audio clock stops when the system suspends it: past this gap with the page's clock, the plan is redone. */
const DRIFT_S = 0.15
const PEAK = 0.11
/** Empty and full lungs: a fifth apart, high enough for a phone's speaker. */
const LOW_HZ = 220
const HIGH_HZ = 330
const pitch = (size: number) => LOW_HZ * (HIGH_HZ / LOW_HZ) ** size

/**
 * The breathing guide by ear: a soft tone that rises with the in-breath, falls with the out-breath and is silent on a
 * hold. Every phase is scheduled on the audio clock, not drawn frame by frame, so it stays in time in a hidden tab.
 * `t0` is the performance.now() of the guide's start, `totalMs` when it ends. Returns how to stop it.
 */
export function startBreathTone(ctx: AudioContext, technique: Technique, t0: number, totalMs: number): () => void {
  const steps = PATTERNS[technique]
  const starts = steps.map((_, i) => steps.slice(0, i).reduce((n, s) => n + s.ms, 0))
  const startOf = (n: number) => Math.floor(n / steps.length) * cycleMs(technique) + starts[n % steps.length]
  const wave = ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0]), new Float32Array([0, 1, 0.28, 0.1]))
  let out = ctx.createGain()
  out.connect(ctx.destination)
  // audio time = page time + base
  let base = NaN
  let next = 0

  const note = (n: number, elapsed: number) => {
    const { phase, ms, to } = steps[n % steps.length]
    if (phase === 'hold') return
    const from = Math.max(startOf(n), elapsed)
    const end = startOf(n) + ms
    const len = (end - from) / 1000
    if (len < 0.2) return
    const at = Math.max(ctx.currentTime, base + (t0 + from) / 1000)
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.setPeriodicWave(wave)
    osc.frequency.setValueAtTime(pitch(breathAt(from, technique).size), at)
    osc.frequency.exponentialRampToValueAtTime(pitch(to), at + len)
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(PEAK, at + Math.min(0.6, len * 0.3))
    gain.gain.setValueAtTime(PEAK, at + len - Math.min(1.2, len * 0.4))
    gain.gain.linearRampToValueAtTime(0, at + len)
    osc.connect(gain).connect(out)
    osc.start(at)
    osc.stop(at + len + 0.05)
  }

  /** Fades out what is playing and drops everything planned after it. */
  const drop = () => {
    const old = out
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
    setTimeout(() => old.disconnect(), 400)
  }

  const fill = () => {
    if (ctx.state !== 'running') return
    const now = performance.now()
    const elapsed = Math.max(0, now - t0)
    const offset = ctx.currentTime - now / 1000
    if (!(Math.abs(offset - base) <= DRIFT_S)) {
      if (!Number.isNaN(base)) {
        drop()
        out = ctx.createGain()
        out.connect(ctx.destination)
      }
      base = offset
      next = breathAt(elapsed, technique).step
    }
    for (; startOf(next) < Math.min(elapsed + AHEAD_MS, totalMs); next++) note(next, elapsed)
  }

  fill()
  const timer = setInterval(fill, TICK_MS)
  ctx.addEventListener('statechange', fill)
  return () => {
    clearInterval(timer)
    ctx.removeEventListener('statechange', fill)
    drop()
  }
}
