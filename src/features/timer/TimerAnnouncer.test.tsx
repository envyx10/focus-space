import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import TimerAnnouncer from './TimerAnnouncer'
import type { Timer } from './useTimer'

type Shown = Pick<Timer, 'status' | 'state' | 'remainingMs'>
const at = (status: Shown['status'], phase: 'work' | 'short', remainingMs: number) => ({ status, remainingMs, state: { mode: 'pomodoro', phase } }) as Shown

it('announces a start, a pause and a change of phase, and nothing on load or as the seconds pass', () => {
  const { rerender } = render(<TimerAnnouncer timer={at('running', 'work', 1_500_000)} />)
  const live = screen.getByRole('status')
  // a reload with the timer running: nothing happened to tell
  expect(live).toBeEmptyDOMElement()
  rerender(<TimerAnnouncer timer={at('running', 'work', 1_499_000)} />)
  expect(live).toBeEmptyDOMElement()
  rerender(<TimerAnnouncer timer={at('paused', 'work', 750_000)} />)
  expect(live).toHaveTextContent('Focus · En pausa · 12:30')
  rerender(<TimerAnnouncer timer={at('running', 'work', 750_000)} />)
  expect(live).toHaveTextContent('Focus · En curso · 12:30')
  rerender(<TimerAnnouncer timer={at('running', 'work', 700_000)} />)
  expect(live).toHaveTextContent('Focus · En curso · 12:30')
  rerender(<TimerAnnouncer timer={at('running', 'short', 300_000)} />)
  expect(live).toHaveTextContent('Descanso · En curso · 05:00')
})
