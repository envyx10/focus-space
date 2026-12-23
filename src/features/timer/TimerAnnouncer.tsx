import { useState } from 'react'
import { useT } from '@/i18n'
import { formatCountdown } from '@/shared/lib/format'
import { phaseLabel } from './labels'
import type { Timer } from './useTimer'

/**
 * Says out loud what the clock only shows: a phase starting, pausing, ending or giving way to the next ("Descanso · En
 * curso · 05:00"). A polite live region above both shells, changed only when that happens: never on the first render
 * (a reload) nor with each second, which a screen reader would read without end.
 */
export default function TimerAnnouncer({ timer }: { timer: Pick<Timer, 'status' | 'state' | 'remainingMs'> }) {
  const t = useT()
  const { status, state, remainingMs } = timer
  const key = `${state.mode}/${state.phase}/${status}`
  const [seen, setSeen] = useState(key)
  const [text, setText] = useState('')
  if (seen !== key) {
    setSeen(key)
    setText(`${phaseLabel(t, state.mode, state.phase)} · ${t(`status.${status}`)} · ${formatCountdown(remainingMs)}`)
  }
  return (
    <p className="sr-only" role="status" data-timer-status>
      {text}
    </p>
  )
}
