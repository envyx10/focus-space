import { lazy, Suspense, useCallback, useEffect, useState, type CSSProperties } from 'react'
import SharedMixNotice from '@/features/audio/SharedMixNotice'
import AccountDialog from '@/features/auth/AccountDialog'
import { onManageAccount } from '@/features/auth/accountDialogBus'
import AuthPage from '@/features/auth/AuthPage'
import { useLoginRoute } from '@/features/auth/loginRoute'
import AutoUpdate from '@/features/notices/AutoUpdate'
import SurveyHost from '@/features/notices/SurveyHost'
import XmasNotice from '@/features/notices/XmasNotice'
import ClaimNotice from '@/features/auth/ClaimNotice'
import { closeBoard, openBoard, useOpenBoard } from '@/features/board/board'
import BoardView from '@/features/board/BoardView'
import { TEXT_ZOOM } from '@/features/prefs/prefs'
import { useTabTitle } from '@/features/timer/alerts'
import { phaseLabel, sessionClock } from '@/features/timer/labels'
import TimerAnnouncer from '@/features/timer/TimerAnnouncer'
import { useI18n } from '@/i18n'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { useShortcuts } from '@/shared/hooks/useShortcuts'
import Boundary, { Broken } from '@/shared/ui/Boundary'
import DesktopApp from './desktop/DesktopApp'
import { useAppState } from './hooks/useAppState'
import { coverScene } from '@/features/visual/cover'
import { MOBILE_QUERY, MOBILE_TABS, type MobileTab } from './mobile/tabs'

// The phone shell is its own chunk: desktop never downloads it, phones fetch it right after the first paint.
const MobileApp = lazy(() => import('./mobile/MobileApp'))
const Scene3D = lazy(() => import('@/features/visual/Scene3D'))

// A home-screen shortcut (manifest.webmanifest) opens straight on a tab: /?tab=tasks. Otherwise a reload (an
// automatic update while the phone was in another app) comes back to the tab it left.
const TAB_KEY = 'focus-space:mobile-tab'
const savedTab = () => {
  try {
    return sessionStorage.getItem(TAB_KEY)
  } catch {
    return null
  }
}
const initialTab = (): MobileTab => {
  const tab = new URLSearchParams(location.search).get('tab') ?? savedTab()
  return MOBILE_TABS.find((x) => x === tab) ?? 'focus'
}

/** Picks the layout (the phone shell below 1024 px, the desktop grid above) and wires the keyboard shortcuts. */
export default function App() {
  const { t } = useI18n()
  const app = useAppState()
  const { ambient, prefs, timer, immersive } = app
  const mobile = useMediaQuery(MOBILE_QUERY)
  // The sign-in page shows the sphere only beside its card (two columns), not on phones or small windows.
  const loginWide = useMediaQuery('(min-width: 861px)')
  const [mobileTab, setMobileTab] = useState<MobileTab>(initialTab)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const login = useLoginRoute(app.session.returnError)
  const { user } = app.session
  const [managing, setManaging] = useState(false)
  useEffect(() => onManageAccount(() => setManaging(true)), [])
  const stopManaging = useCallback(() => setManaging(false), [])
  const closeLogin = login.close
  const boardId = useOpenBoard()
  const boardTask = app.tasks.tasks.find((k) => k.id === boardId)
  // Its task was deleted elsewhere (another tab, another device): the board is closed, not just out of sight.
  const boardGone = boardId !== null && app.tasks.loaded && !boardTask
  useEffect(() => {
    if (boardGone) closeBoard()
  }, [boardGone])
  // The whiteboard covers the whole app: what moves under it (the snow) rests meanwhile.
  const boardOpen = !!boardTask
  useEffect(() => (boardOpen ? coverScene() : undefined), [boardOpen])
  const showLogin = login.open && app.session.available && !user
  // Signed in (by email here, or back from GitHub/Google): the sign-in page has done its job.
  useEffect(() => {
    if (user && login.open) closeLogin()
  }, [user, login.open, closeLogin])
  useEffect(() => {
    try {
      sessionStorage.setItem(TAB_KEY, mobileTab)
    } catch {
      // no storage: a reload opens on the default tab
    }
  }, [mobileTab])

  // Anything that a reload would cut off: a running timer, a finished phase waiting to be acknowledged (that state is
  // not saved), or sound playing (the mix, the radio), or focus mode, or an open whiteboard. A podcast in the link card is checked by AutoUpdate itself.
  // Focus mode (fullscreen, only the clock) is meant to be left alone, and neither it nor fullscreen survives a reload.
  const busy =
    !!boardTask ||
    // on screen is the only place they are
    app.tasks.localError ||
    immersive.immersive ||
    timer.running || timer.status === 'waiting' || app.lofi.playing || (!prefs.muted && Object.values(prefs.volumes).some((v) => v > 0))

  useTabTitle(timer.running, timer.remainingMs, phaseLabel(t, timer.state.mode, timer.state.phase), timer.status === 'waiting', timer.status === 'paused')

  // On the phone shell, single-key shortcuts wait while a sheet (a modal) is open: Space must not start the timer behind it.
  const free = (fn: () => void) => () => (mobile && document.querySelector('.m-sheet-root') ? undefined : fn())
  // The tasks open full screen cover the page: what would open or take the focus behind them waits too.
  const uncovered = (fn: () => void) => () => (document.querySelector('.tf') ? undefined : fn())
  useShortcuts({
    toggleTimer: free(app.toggleTimer),
    newTask: free(uncovered(() => document.querySelector<HTMLInputElement>('[data-new-task]')?.focus())),
    // The task open full screen, else the one marked as now, else the first pending.
    board: free(() => {
      const { tasks } = app.tasks
      const id = document.querySelector<HTMLElement>('[data-open-task]')?.dataset.openTask ?? (tasks.find((k) => k.active) ?? tasks.find((k) => !k.done))?.id
      if (id) openBoard(id)
    }),
    mute: free(() => ambient.setMuted(!prefs.muted)),
    calm: free(() => ambient.setCalm(!prefs.calm)),
    immersive: free(() => (immersive.immersive ? immersive.exit() : immersive.enter())),
    settings: uncovered(() => (mobile ? setMobileTab((tab) => (tab === 'settings' ? 'focus' : 'settings')) : setSettingsOpen((open) => !open))),
    escape: () => (immersive.immersive ? immersive.exit() : setSettingsOpen(false)),
  }, prefs.keys)

  // Theme and text size for what lives in document.body, above both shells.
  const noticeStyle = { ...app.themeStyle, '--sv-zoom': TEXT_ZOOM[mobile ? 'mobile' : 'desktop'][prefs.textScale] } as CSSProperties

  // The ideas dialog lives above both shells: crossing the breakpoint (a tablet turning) must not close it and lose the text.
  return (
    <>
      {mobile ? (
        <Boundary fallback={<Broken whole />}>
          <Suspense fallback={null}>
            <MobileApp app={app} tab={mobileTab} onTab={setMobileTab} sceneAway={showLogin || !!boardTask} />
          </Suspense>
        </Boundary>
      ) : (
        <DesktopApp app={app} settingsOpen={settingsOpen} onSettingsOpen={setSettingsOpen} sceneAway={showLogin || !!boardTask} />
      )}
      {showLogin && (
        <AuthPage
          session={app.session}
          onClose={closeLogin}
          visual={
            !prefs.calm &&
            loginWide && (
              <Boundary fallback={null}>
                <Suspense fallback={null}>
                  <Scene3D getLevels={app.getLevels} accent={prefs.accent} />
                </Suspense>
              </Boundary>
            )
          }
          style={noticeStyle} />
      )}
      {boardTask && (
        <BoardView
          key={boardTask.id}
          task={boardTask}
          owner={app.owner}
          describe={app.tasks.describe}
          onClose={closeBoard}
          clock={sessionClock(timer.status, timer.remainingMs, app.now)}
          running={timer.running}
          muted={prefs.muted}
          onMute={() => ambient.setMuted(!prefs.muted)}
          radio={app.lofi.playing}
          onRadio={app.lofi.toggle}
          style={noticeStyle}
        />
      )}
      <TimerAnnouncer timer={timer} />
      <AutoUpdate busy={busy} />
      <SurveyHost themeStyle={noticeStyle} />
      <XmasNotice xmas={prefs.xmas} onXmas={ambient.setXmas} calm={prefs.calm} phone={mobile} style={noticeStyle} />
      <SharedMixNotice
        onApply={(mix) => {
          ambient.applyMix(mix)
          // Applying it means wanting to hear it, also where the sound was left muted.
          ambient.setMuted(false)
        }}
        onSave={ambient.addScene}
        style={noticeStyle}
      />
      {managing && user && <AccountDialog session={app.session} onClose={stopManaging} style={noticeStyle} />}
      <ClaimNotice claim={app.claim} style={noticeStyle} />
    </>
  )
}
