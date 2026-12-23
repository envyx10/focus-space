import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import ConfirmSheet, { type Confirmation } from '@/app/mobile/components/ConfirmSheet'
import RhythmHint from '@/app/mobile/components/RhythmHint'
import TaskPickerSheet from '@/app/mobile/components/TaskPickerSheet'
import { phaseName as nameOf } from '@/app/mobile/labels'
import { haptic } from '@/app/mobile/platform'
import BreakCorner from '@/features/break/BreakCorner'
import type { BreathSetup } from '@/features/break/setup'
import { FEEDBACK_ON } from '@/features/notices/survey'
import SurveyEntry from '@/features/notices/SurveyEntry'
import type { Task } from '@/features/tasks/types'
import ClockDigits from '@/features/timer/ClockDigits'
import FreeMinutesStepper from '@/features/timer/FreeMinutesStepper'
import { startLabel } from '@/features/timer/labels'
import type { TimerMode } from '@/features/timer/timer'
import type { Timer } from '@/features/timer/useTimer'
import { sky, type Now } from '@/features/weather/api'
import { LANGS, useI18n } from '@/i18n'
import { useBackLayer } from '@/shared/hooks/useBackLayer'
import { useSignal } from '@/shared/hooks/useSignal'
import { formatCountdown, formatDay, formatTime, pad2 } from '@/shared/lib/format'
import Boundary from '@/shared/ui/Boundary'
import Icon from '@/shared/ui/Icon'
import BreathFailed from '@/features/break/BreathFailed'

const BreathGame = lazy(() => import('@/features/break/BreathGame'))

/** How long "Exit" stays on screen in immersive mode after a tap. */
const CHROME_MS = 3500

type Props = {
  timer: Timer
  now: Date
  /** The weather where the phone is (App reads it once for both layouts); null until known or without permission. */
  weather?: Now | null
  tasks: Task[]
  setActive: (id: string | null) => Promise<void>
  /** The particle sphere (or nothing in calm mode). */
  scene: ReactNode
  /** Settings › "breathing in the breaks": the invite takes the task line's place during a Pomodoro break. */
  breakGame: boolean
  /** The breathing guide's settings. */
  breath?: BreathSetup
  muted: boolean
  onMute: () => void
  immersive: boolean
  onImmersive: () => void
  onExitImmersive: () => void
  /** Bumped by the Space shortcut (iPad with a keyboard): does what the main button does. */
  toggleSignal: number
  /** Whether this tab is the one on screen: every tab stays mounted. */
  shown?: boolean
  /** Go to the Tasks tab (from the empty task picker). */
  onOpenTasks: () => void
}

export default function FocusView({ timer, now, weather = null, tasks, setActive, scene, breakGame, breath, muted, onMute, immersive, onImmersive, onExitImmersive, toggleSignal, shown = true, onOpenTasks }: Props) {
  const { t, lang, setLang } = useI18n()
  const { state, running, status, remainingMs } = timer
  const mode = state.mode
  // Opens on the timer: on a phone the app is opened to start a session (the local time is one tap away, "Hora").
  const [clock, setClock] = useState(false)
  const [breathe, setBreathe] = useState(false)
  const [confirm, setConfirm] = useState<Confirmation | null>(null)
  const [picker, setPicker] = useState(false)
  const [chrome, setChrome] = useState(false)

  const phaseName = nameOf(t, mode, state.phase)
  const active = tasks.find((k) => k.active && !k.done)
  const inProgress = running || status === 'paused'

  // A phase with time already spent asks first, in a sheet instead of the browser's confirm().
  const sure = (ask: string, run: () => void) => (inProgress ? setConfirm({ ask, run }) : run())
  const pick = (m: TimerMode | 'clock') => {
    setBreathe(false)
    if (m === 'clock') return setClock(true)
    const go = () => {
      setClock(false)
      if (m !== mode) timer.setMode(m)
    }
    if (m !== mode) sure(t('focus.confirmMode'), go)
    else go()
  }
  const start = () => {
    setClock(false)
    setBreathe(false)
    haptic(12)
    if (!running) timer.start()
  }
  const pause = () => {
    haptic(8)
    timer.pause()
  }
  const pauses = running && !clock

  useSignal(toggleSignal, () => (pauses ? pause() : start()))

  // The phone's Back leaves the breathing view or the full screen, not the app.
  // Not from another tab: Back would close a view nobody is looking at, and seem to do nothing.
  useBackLayer(breathe && shown, () => setBreathe(false))
  useBackLayer(immersive, onExitImmersive)

  // Escape (a keyboard on a tablet) leaves the breathing view, like its "Done" button.
  useEffect(() => {
    if (!breathe) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.m-sheet-root, .wb') && setBreathe(false)
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [breathe])

  // Immersive: the controls hide; a tap on the screen brings "Exit" back for a few seconds.
  useEffect(() => {
    if (!chrome) return
    const id = setTimeout(() => setChrome(false), CHROME_MS)
    return () => clearTimeout(id)
  }, [chrome])

  const label = breathe ? t('break.title') : clock ? t('focus.localTime') : phaseName
  const chip = (
    <button className={`m-task-chip${active ? ' has-task' : ''}`} onClick={() => setPicker(true)}>
      <span className="m-task-chip-k">{active ? t('m.workingOn') : t('m.pickTask')}</span>
      <span className="m-task-chip-v">{active ? active.text : t('focus.noTask')}</span>
      <Icon name="next" />
    </button>
  )

  return (
    <div className={`m-focus${breathe ? ' is-breathing' : ''}`} data-rest={(!clock && !breathe && mode === 'pomodoro' && state.phase !== 'work') || undefined} onClick={() => immersive && setChrome(true)}>
      <div className="m-stage-bg">{scene}</div>

      <header className="m-focus-top" inert={immersive}>
        <div className="m-focus-id">
          <span className="num">01</span>
          <span className="lbl">{label}</span>
        </div>
        {/* Not a live region: it holds a running clock. Status and phase changes are announced by TimerAnnouncer, in App. */}
        <div className="m-focus-status">
          <span>{t('header.session', { n: pad2(timer.sessionNumber) })}</span>
          <span className={status === 'running' ? 'acc' : 'm-dim'}>{t(`status.${status}`)}</span>
          {/* the other clock: local time over a timer, or the running timer over the local time */}
          {/* (the breathing view hides the big clock: what is left of the phase stays here) */}
          {breathe && inProgress ? (
            <span className={running ? 'acc' : undefined} role="timer" aria-label={t('focus.timer')}>
              {phaseName} · {formatCountdown(remainingMs)}
            </span>
          ) : !clock ? (
            <span className="m-dim" aria-label={t('focus.localTime')}>
              {formatTime(now)}
            </span>
          ) : (
            running && <span className="acc">{formatCountdown(remainingMs)}</span>
          )}
        </div>
        {/* the day and the weather where the phone is, which the desktop shows in its header */}
        <p className="m-focus-day m-dim">
          {formatDay(now, lang)}
          {weather && ` · ${weather.temp}° ${t(`weather.${sky(weather.code)}`)}`}
        </p>
        <div className="m-focus-tools">
          {/* Two languages: one tap swaps them; the label shows the one in use. */}
          <button
            className="m-tool"
            lang={lang}
            aria-label={`${t('settings.language')}: ${t(`lang.${lang}`)}`}
            onClick={() => setLang(LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length])}
          >
            {lang.toUpperCase()}
          </button>
          <button className={`m-tool${muted ? ' is-on' : ''}`} onClick={onMute} aria-label={muted ? t('mute.on') : t('mute.off')} aria-pressed={muted}>
            <Icon name={muted ? 'muted' : 'sound'} />
          </button>
          <button className={`m-tool has-label${breathe ? ' is-on' : ''}`} onClick={() => setBreathe((b) => !b)} aria-pressed={breathe}>
            <Icon name={breathe ? 'close' : 'breathe'} />
            {breathe ? t('m.breatheDone') : t('focus.modeBreathe')}
          </button>
          <button className="m-tool" onClick={onImmersive} aria-label={t('m.immersive')}>
            <Icon name="fullscreen" />
          </button>
        </div>
      </header>

      {!breathe && (
        <>
          <div className="m-modes" inert={immersive}>
            <div className="m-seg" role="group" aria-label={t('focus.modeGroup')}>
              <button aria-pressed={!clock && mode === 'pomodoro'} onClick={() => pick('pomodoro')}>
                {t('focus.modePomodoro')}
              </button>
              <button aria-pressed={!clock && mode === 'free'} onClick={() => pick('free')}>
                {t('focus.modeFree')}
              </button>
              <button aria-pressed={clock} onClick={() => pick('clock')}>
                {t('focus.modeClock')}
              </button>
            </div>
            {!clock && mode === 'free' && <FreeMinutesStepper className="m-stepper" minutes={timer.freeMinutes} onChange={timer.setFreeMinutes} />}
            <p className="m-hint">
              <RhythmHint timer={timer} showTime={clock} />
            </p>
            {FEEDBACK_ON && !immersive && <SurveyEntry className="sv-entry-m" away={timer.running && !timer.inBreak} />}
          </div>

          <div className="m-clock">
            <ClockDigits className="m-clock-digits" showTime={clock} remainingMs={remainingMs} now={now} />
          </div>

          <div className="m-focus-foot" inert={immersive}>
            <div className="m-task-line">
              {breakGame ? (
                <BreakCorner inBreak={timer.inBreak} breakId={`${timer.sessionNumber}-${state.phase}`} remaining={formatCountdown(remainingMs)} setup={breath} fallback={chip} />
              ) : (
                chip
              )}
            </div>
            <div className="m-actions">
              {!clock && (
                <button className="m-sq-btn" onClick={() => sure(t('focus.confirmReset'), timer.reset)} aria-label={t('focus.reset')}>
                  <Icon name="reset" />
                </button>
              )}
              {!clock && mode === 'pomodoro' && (
                <>
                  <button className="m-sq-btn m-sq-text" onClick={timer.extend} aria-label={t('focus.extendHint')}>
                    {t('focus.extend')}
                  </button>
                  <button className="m-sq-btn" onClick={timer.skip} aria-label={t('focus.skipHint')}>
                    <Icon name="skip" />
                  </button>
                </>
              )}
              <button className="m-primary" onClick={pauses ? pause : start}>
                <Icon name={pauses ? 'pause' : 'play'} />
                {pauses ? t('focus.pause') : startLabel(t, status, phaseName)}
              </button>
            </div>
          </div>
        </>
      )}

      {breathe && (
        <div className="m-breath-host">
          <Boundary fallback={<BreathFailed onClose={() => setBreathe(false)} />}>
          <Suspense fallback={null}>
            {/* No zen button in the guide's foot: the top bar already has focus mode, and the foot has no room. */}
            <BreathGame mode setup={breath} onClose={() => setBreathe(false)} />
          </Suspense>
          </Boundary>
        </div>
      )}

      {immersive && (
        <button className={`m-exit-immersive${chrome ? ' is-shown' : ''}`} onClick={(e) => (e.stopPropagation(), onExitImmersive())}>
          <Icon name="close" />
          {t('m.exitImmersive')}
        </button>
      )}

      <ConfirmSheet confirm={confirm} onClose={() => setConfirm(null)} />
      <TaskPickerSheet open={picker} onClose={() => setPicker(false)} tasks={tasks} setActive={setActive} onOpenTasks={onOpenTasks} />
    </div>
  )
}
