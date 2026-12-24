import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '@/i18n'
import { focusIfLost } from '@/shared/hooks/useFocusReturn'
import Boundary from '@/shared/ui/Boundary'
import Icon from '@/shared/ui/Icon'
import BreathFailed from './BreathFailed'
import './styles/index.css'
import type { BreathSetup } from './setup'

const BreathGame = lazy(() => import('./BreathGame'))

const ENDED_MS = 2500

type Props = {
  /** A Pomodoro break is on (running or paused). */
  inBreak: boolean
  /** Changes with every break, so dismissing one doesn't hide the next. */
  breakId: string
  remaining: string
  /** The guide's settings (technique, sound…). */
  setup?: BreathSetup
  /** What the task line shows when there is no invite: the active task or its placeholder. */
  fallback?: ReactNode
}

/** During a break: a quiet invite to the breathing game, and the game itself. */
export default function BreakCorner({ inBreak, breakId, remaining, setup, fallback = null }: Props) {
  const t = useT()
  const [dismissed, setDismissed] = useState<string | null>(null)
  // The open game, drawn on the whole clock panel (the task line it lives in is too small to hold it).
  const [panel, setPanel] = useState<Element | 'inline' | null>(null)
  const open = panel !== null
  // The panel the invite lives in: where the focus goes when the invite or the guide it opened is gone.
  const host = useRef<Element | null>(null)
  const refocus = () =>
    requestAnimationFrame(() => focusIfLost(host.current?.querySelector<HTMLElement>('.br-invite-go') ?? host.current?.querySelector<HTMLElement>('.btn.primary, .m-primary')))
  const close = () => {
    setPanel(null)
    refocus()
  }

  // Break over while playing: say so, then close on its own.
  useEffect(() => {
    if (inBreak || !open) return
    const id = setTimeout(close, ENDED_MS)
    return () => clearTimeout(id)
  }, [inBreak, open])

  if (open) {
    const game = (
      <Boundary fallback={<BreathFailed onClose={close} />}>
        <Suspense fallback={null}>
          <BreathGame remaining={remaining} ended={!inBreak} setup={setup} onClose={close} />
        </Suspense>
      </Boundary>
    )
    return panel === 'inline' ? game : createPortal(game, panel)
  }

  if (!inBreak || dismissed === breakId) return fallback
  return (
    <div className="br-invite" role="status">
      <button
        className="br-invite-go"
        onClick={(e) => {
          host.current = e.currentTarget.closest('.focus, .m-focus')
          setPanel(host.current ?? 'inline')
        }}
      >
        <span className="br-dot" aria-hidden />
        {t('break.invite')}
      </button>
      <button
        className="br-invite-x"
        aria-label={t('break.dismiss')}
        onClick={(e) => {
          host.current = e.currentTarget.closest('.focus, .m-focus')
          setDismissed(breakId)
          refocus()
        }}
      >
        <Icon name="close" />
      </button>
    </div>
  )
}
