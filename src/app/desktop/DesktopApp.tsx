import { lazy, Suspense, useRef, useState, type CSSProperties } from 'react'
import type { AppState } from '@/app/hooks/useAppState'
import Boundary from '@/shared/ui/Boundary'
import MixerBar from '@/features/audio/MixerBar'
import SleepMenu from '@/features/audio/SleepMenu'
import AccountMenu from '@/features/auth/AccountMenu'
import BreakCorner from '@/features/break/BreakCorner'
import LofiBlock from '@/features/lofi/LofiBlock'
import { FEEDBACK_ON } from '@/features/notices/survey'
import SurveyEntry from '@/features/notices/SurveyEntry'
import UpdateBadge from '@/features/notices/UpdateBadge'
import PodcastPlayer from '@/features/podcast/PodcastPlayer'
import { TEXT_ZOOM } from '@/features/prefs/prefs'
import SettingsMenu from '@/features/settings/SettingsMenu'
import FocusTasks from '@/features/tasks/components/FocusTasks'
import TasksPanel from '@/features/tasks/components/TasksPanel'
import FocusPanel from '@/features/timer/FocusPanel'
import { phaseLabel, sessionClock } from '@/features/timer/labels'
import Grain from '@/features/visual/Grain'
import ChristmasTree from '@/features/visual/ChristmasTree'
import Snow from '@/features/visual/Snow'
import { isChristmasSeason } from '@/features/visual/season'
import { TYPEFACES } from '@/features/visual/typefaces'
import Weather from '@/features/weather/Weather'
import { useI18n } from '@/i18n'
import { formatCountdown, formatDay } from '@/shared/lib/format'
import Cycler from '@/shared/ui/Cycler'
import Icon from '@/shared/ui/Icon'
import Header from './Header'

// three.js is ~150 kB gzip: load it after the first paint so the clock and tasks appear instantly.
const Scene3D = lazy(() => import('@/features/visual/Scene3D'))

type Props = {
  app: AppState
  settingsOpen: boolean
  onSettingsOpen: (open: boolean) => void
  /** Another view (the sign-in page) shows the sphere: this one rests meanwhile. */
  sceneAway?: boolean
}

/** The desktop grid: header, tasks, the clock panel, the mixer and the lofi player. */
export default function DesktopApp({ app, settingsOpen, onSettingsOpen, sceneAway = false }: Props) {
  const { t, lang } = useI18n()
  const { ambient, prefs, timer, tasks, now, immersive, lofi } = app
  const activeTask = tasks.tasks.find((k) => k.active)
  // Closing the card unmounts the embed, which stops it; the link itself stays saved.
  const [podcastOpen, setPodcastOpen] = useState(false)
  // Closing in focus mode removes the card, so keyboard focus moves to the exit button instead of the page.
  const exitRef = useRef<HTMLButtonElement>(null)

  return (
    <div
      className="app"
      style={{ ...app.themeStyle, '--zoom': TEXT_ZOOM.desktop[prefs.textScale] } as CSSProperties}
      data-immersive={immersive.immersive || undefined}
      data-muted={prefs.muted || undefined}
    >
      <header className="region-header" data-region="header">
        <Header
          sessionNumber={timer.sessionNumber}
          now={now}
          weather={app.weather}
          status={timer.status}
          resting={timer.inBreak}
          muteSlot={
            // The label flips with the state, so no aria-pressed; aria-label keeps a name where the label is hidden.
            <button className="hd-mute" aria-label={prefs.muted ? t('mute.on') : t('mute.off')} title={t('mute.hint')} onClick={() => ambient.setMuted(!prefs.muted)}>
              <span className="hd-mute-label">{prefs.muted ? t('mute.on') : t('mute.off')}</span>
              <Icon name={prefs.muted ? 'muted' : 'sound'} />
            </button>
          }
          sleepSlot={<SleepMenu sleep={app.sleep} />}
          settingsSlot={
            <SettingsMenu
              prefs={prefs}
              config={timer.config}
              stats={app.stats}
              today={app.today}
              open={settingsOpen}
              onOpenChange={onSettingsOpen}
              onConfig={timer.setConfig}
              onChime={ambient.setChimeVolume}
              onChimeSound={ambient.setChimeSound}
              onNotify={ambient.setNotify}
              onCalm={ambient.setCalm}
              onXmas={ambient.setXmas}
              onBreakGame={ambient.setBreakGame}
              onKeys={ambient.setKeys}
              onWeather={ambient.setWeather}
              onMuted={ambient.setMuted}
              onTextScale={ambient.setTextScale}
              onAccent={ambient.setAccent}
              onSaveScene={ambient.saveScene}
              onApplyScene={ambient.applyScene}
              onDeleteScene={ambient.deleteScene}
              onImmersive={immersive.enter}
              onSlots={ambient.setSlots}
            />
          }
          accountSlot={(app.session.available || app.session.user) && <AccountMenu session={app.session} />}
          updateSlot={<UpdateBadge />}
        />
      </header>

      <section className="region-tasks" data-region="tasks">
        <TasksPanel
          tasks={tasks.tasks}
          synced={app.synced}
          canSignIn={app.session.available}
          saveError={tasks.error}
          localError={tasks.localError}
          add={tasks.add}
          toggle={tasks.toggle}
          edit={tasks.edit}
          describe={tasks.describe}
          remove={tasks.remove}
          setActive={tasks.setActive}
          move={tasks.move}
          restore={tasks.restore}
          clearDone={tasks.clearDone}
          addMany={tasks.addMany}
          prioritize={tasks.prioritize}
          sortByPriority={tasks.sortByPriority}
          clock={
            <span className={`tf-clock${timer.running ? ' is-on' : ''}`} role="timer" aria-label={timer.status === 'idle' ? t('focus.localTime') : `${phaseLabel(t, timer.state.mode, timer.state.phase)} · ${t(`status.${timer.status}`)}`}>
              {/* which phase the countdown belongs to: a break must not read as focus time */}
              {timer.status !== 'idle' && <span className="tf-clock-phase">{phaseLabel(t, timer.state.mode, timer.state.phase)}</span>}
              {sessionClock(timer.status, timer.remainingMs, now)}
            </span>
          }
        />
      </section>

      <main className="region-focus" data-region="focus">
        <FocusPanel
          remainingMs={timer.remainingMs}
          running={timer.running}
          status={timer.status}
          mode={timer.state.mode}
          phase={timer.state.phase}
          freeMinutes={timer.freeMinutes}
          activeTaskText={activeTask?.text ?? null}
          topSlot={FEEDBACK_ON && !immersive.immersive && <SurveyEntry away={timer.running && !timer.inBreak} />}
          taskSlot={
            // undefined, not false, when off: the panel falls back to the task line only on null/undefined
            prefs.breakGame ? (
              <BreakCorner
                inBreak={timer.inBreak}
                breakId={`${timer.sessionNumber}-${timer.state.phase}`}
                remaining={formatCountdown(timer.remainingMs)}
                setup={app.breath}
                fallback={activeTask?.text ?? <span className="focus-dim">{t('focus.noTask')}</span>}
              />
            ) : undefined
          }
          onStart={timer.start}
          onPause={timer.pause}
          onReset={timer.reset}
          onSkip={timer.skip}
          onExtend={timer.extend}
          onModeChange={timer.setMode}
          onFreeMinutes={timer.setFreeMinutes}
          now={now}
          zen={immersive.immersive}
          onZen={immersive.enter}
          breath={app.breath}
          toggleSignal={app.toggleSignal}
          dateSlot={
            <>
              {formatDay(now, lang)} <Weather now={app.weather} />
            </>
          }
          sceneControl={
            <Cycler
              label={t('type.label')}
              options={TYPEFACES.map((f) => ({ id: f.id, label: f.id === 'suiza' ? t('typeface.suiza') : f.label }))}
              value={prefs.font}
              onChange={ambient.setFont}
            />
          }
        >
          {!prefs.calm && (
            <Boundary fallback={null}>
              <Suspense fallback={null}>
                <Scene3D getLevels={app.getLevels} accent={prefs.accent} paused={sceneAway} />
              </Suspense>
            </Boundary>
          )}
        </FocusPanel>
        {immersive.immersive && (
          <button ref={exitRef} className="exit-immersive" onClick={immersive.exit}>
            {t('immersive.exit')}
          </button>
        )}
      </main>

      {/* One rail for the focus-mode list and the link card: CSS docks it under the tasks or beside the clock,
          and the card stays the same node across modes so the player keeps playing. Closed, the card is just its
          header bar, so the button sits where the player opens. Focus mode only keeps an open card. */}
      <div className="side-rail" data-snow="top">
        {immersive.immersive && <FocusTasks tasks={tasks.tasks} />}
        {(podcastOpen || !immersive.immersive) && (
          <section className="pod-card" aria-label={t('podcast.label')}>
            <button
              className="pod-card-head lbl"
              aria-expanded={podcastOpen}
              aria-label={podcastOpen ? t('podcast.close') : t('podcast.open')}
              aria-describedby={podcastOpen ? undefined : 'pod-card-hint'}
              onClick={() => {
                if (podcastOpen && immersive.immersive) exitRef.current?.focus()
                setPodcastOpen((o) => !o)
              }}
            >
              {/* Closed, "Tu enlace" alone says nothing to someone new: a line says what it is for. */}
              <span className="pod-card-title">
                <span>{t('podcast.label')}</span>
                {!podcastOpen && (
                  <small id="pod-card-hint" className="pod-card-hint">
                    {t('podcast.hint')}
                  </small>
                )}
              </span>
              <Icon name={podcastOpen ? 'close' : 'plus'} />
            </button>
            {podcastOpen && <PodcastPlayer url={prefs.podcastUrl} onUrl={ambient.setPodcastUrl} />}
          </section>
        )}
      </div>

      <section className="region-mixer" data-region="mixer">
        <MixerBar prefs={prefs} onVolume={ambient.setVolume} onVariant={ambient.setVariant} onSlots={ambient.setSlots} onSaveScene={ambient.saveScene} onApplyScene={ambient.applyScene} onDeleteScene={ambient.deleteScene} />
      </section>

      <section className="region-lofi" data-region="lofi">
        <LofiBlock
          status={lofi.status}
          playing={lofi.playing}
          volume={prefs.lofiVolume}
          onToggle={lofi.toggle}
          onVolume={ambient.setLofiVolume}
          station={lofi.station}
          onStation={app.selectStation}
          hat={!prefs.calm && prefs.xmas && isChristmasSeason()}
        />
      </section>

      {!prefs.calm && <Grain />}
      {!prefs.calm && prefs.xmas && isChristmasSeason() && (
        <>
          <Snow quiet={timer.running && !timer.inBreak} />
          <ChristmasTree />
        </>
      )}
    </div>
  )
}
