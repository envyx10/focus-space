import { useEffect, useState } from 'react'
import { tr } from '~/i18n'

/** Where a demo timer is: running towards `endsAt`, or stopped with `left` to go. */
export type Demo = { endsAt: number | null; left: number }

const FOCUS_MS = 25 * 60_000

export const leftOf = (d: Demo, now: number) => (d.endsAt === null ? d.left : Math.max(0, d.endsAt - now))
export const flip = (d: Demo): Demo => {
  const left = leftOf(d, Date.now())
  return d.endsAt === null ? { endsAt: Date.now() + (left || FOCUS_MS), left } : { endsAt: null, left }
}

/** Minutes and seconds of a demo timer, moving once a second while it runs. */
export function useClock(d: Demo): { mm: string; ss: string; done: number } {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    setNow(Date.now())
    if (d.endsAt === null) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [d])
  const s = Math.ceil(leftOf(d, now) / 1000)
  return { mm: String(Math.floor(s / 60)).padStart(2, '0'), ss: String(s % 60).padStart(2, '0'), done: 1 - (s * 1000) / FOCUS_MS }
}

/** The desktop app's floating timer (focus-space-desktop, src/desktop/float.html), drawn at its real size. */
export default function FloatTimer({ demo, onToggle }: { demo: Demo; onToggle: () => void }) {
  const { mm, ss, done } = useClock(demo)
  const running = demo.endsAt !== null
  return (
    <div className="float" data-running={running || undefined}>
      <button type="button" className="float__play" aria-label={running ? tr('Pausar el temporizador de muestra', 'Pause the sample timer') : tr('Iniciar el temporizador de muestra', 'Start the sample timer')} onClick={onToggle}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={running ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l14 8-14 8z'} />
        </svg>
      </button>
      <span className="float__text">
        <span className="float__clock">{`${mm}:${ss}`}</span>
        <span className="float__phase">Focus</span>
      </span>
      <span className="float__side" aria-hidden="true">
        {['M6 6l12 12M18 6L6 18', 'M8 16L18 6M10 6h8v8M18 18H6V6', 'M4 8h10M18 8h2M4 16h2M10 16h10M14 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0M6 16a2 2 0 1 0 4 0a2 2 0 1 0-4 0'].map((d) => (
          <svg key={d} viewBox="0 0 24 24">
            <path d={d} />
          </svg>
        ))}
      </span>
      <span className="float__bar" aria-hidden="true">
        <i style={{ transform: `scaleX(${done})` }} />
      </span>
    </div>
  )
}
