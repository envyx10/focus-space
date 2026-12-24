import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useAmbient } from '@/features/audio/useAmbient'
import { useSleepTimer } from '@/features/audio/useSleepTimer'
import { usePruneBoards } from '@/features/board/usePruneBoards'
import { useClaimGate } from '@/features/auth/useClaim'
import { useSession } from '@/features/auth/useSession'
import { onGuidedSession } from '@/features/break/guided'
import type { BreathSetup } from '@/features/break/setup'
import { STATIONS, useYouTubeLofi } from '@/features/lofi/useYouTubeLofi'
import { onAccent } from '@/features/prefs/accent'
import { usePrefsSync } from '@/features/prefs/usePrefsSync'
import { useStats } from '@/features/stats/useStats'
import { accountUsedHere, useTaskRepo } from '@/features/tasks/hooks/useTaskRepo'
import { useTasks } from '@/features/tasks/hooks/useTasks'
import { usePruneImages } from '@/features/tasks/editor/usePruneImages'
import { useMediaSync } from '@/features/tasks/editor/useMediaSync'
import { todayKey } from '@/features/timer/timerStore'
import { useTimer } from '@/features/timer/useTimer'
import { useTypeface } from '@/features/visual/useTypeface'
import { useWeather } from '@/features/weather/useWeather'
import { useLatest } from '@/shared/hooks/useLatest'
import { useImmersive } from './useImmersive'
import { useNow } from './useNow'

/** How much of the mix and the radio is left while the breathing guide's tone plays. */
const DUCK = 0.5

/**
 * Everything both layouts share: preferences and sound, the timer, tasks, the account and the clock. The desktop grid
 * and the phone shell are two views over this one state.
 */
export function useAppState() {
  const ambient = useAmbient()
  const { prefs } = ambient
  const weather = useWeather(prefs.weather)
  const now = useNow()
  const { stats, addFocus, addBreath } = useStats()

  const timer = useTimer({
    // "Mute all" covers the end-of-phase chime too.
    chimeVolume: prefs.muted ? 0 : prefs.chimeVolume,
    chimeSound: prefs.chimeSound,
    notify: prefs.notify,
    onFocus: (ms, sessions, day, endedAt) => addFocus(day, ms, sessions, endedAt),
  })
  // The end is the same as "Mute all": the mix stays as it was, and unmuting brings everything back.
  const { setMuted, setFade } = ambient
  const sleep = useSleepTimer(() => setMuted(true))
  // One level for everything that turns the sound down for a while: the sleep timer and the breathing guide's tone.
  const [ducked, setDucked] = useState(false)
  const level = sleep.gain * (ducked ? DUCK : 1)
  useEffect(() => setFade(level), [setFade, level])
  // The radio is YouTube's player, outside our Web Audio graph: the fade goes through its own volume.
  const player = useYouTubeLofi(prefs.lofiVolume * level, prefs.lofiStation, prefs.muted, ambient.setLofiStation)
  // A guided meditation's voice and the radio don't mix: the radio pauses for the session and comes back after, only
  // if it was the session that paused it. Playing the radio by hand meanwhile hands it back to the user.
  const radio = useLatest(player)
  const guided = useRef(false)
  const pausedBySession = useRef(false)
  const byHand = useRef(false)
  useEffect(() => {
    if (!player.playing) return
    // It started by itself during a session (it was still loading, or the sound was unmuted): it waits for the end.
    pausedBySession.current = guided.current && !byHand.current
    if (pausedBySession.current) radio.current.toggle()
  }, [player.playing, radio])
  useEffect(
    () =>
      onGuidedSession((on) => {
        guided.current = on
        const r = radio.current
        if (on) {
          byHand.current = false
          if (!r.playing) return
          pausedBySession.current = true
          r.toggle()
        } else if (pausedBySession.current) {
          pausedBySession.current = false
          if (!r.playing) r.toggle()
        }
      }),
    [radio],
  )
  // Play pressed with everything muted would wait in silence, looking broken: it asks for sound, so the sound comes back
  // first. The radio starts once it has (a stream the mute had paused resumes by itself; any other is started here).
  const mutedNow = useLatest(prefs.muted)
  const playOnUnmute = useRef(false)
  const toggleRadio = useCallback(() => {
    byHand.current = true
    if (mutedNow.current && !radio.current.playing) {
      playOnUnmute.current = true
      return setMuted(false)
    }
    radio.current.toggle()
  }, [radio, mutedNow, setMuted])
  useEffect(() => {
    if (prefs.muted || !playOnUnmute.current) return
    playOnUnmute.current = false
    radio.current.resume()
  }, [prefs.muted, radio])
  const lofi = { ...player, toggle: toggleRadio }
  const session = useSession()
  // The account only syncs once there's no question about its data pending (useClaim).
  const { claim, syncUser } = useClaimGate(session.user)
  const { repo, synced } = useTaskRepo(syncUser)
  usePrefsSync(syncUser?.id ?? null, prefs, ambient.adoptPrefs, ambient.fromTab)
  const tasks = useTasks(repo)
  // Pasted images whose description was deleted or edited away are cleared once the list is in: a complete list only,
  // so never before the session is known, nor from the browser's own list where an account's tasks have been.
  const complete = tasks.loaded && session.ready && (synced || !accountUsedHere())
  /** Whose tasks are on screen: an account's, or null for the browser's own. */
  const owner = synced ? (syncUser?.id ?? null) : null
  usePruneImages(tasks.tasks, complete && tasks.read, owner)
  usePruneBoards(tasks.tasks, complete && tasks.read, owner)
  useMediaSync(owner, tasks.tasks, complete && tasks.read)
  const immersive = useImmersive()
  const displayFont = useTypeface(prefs.font)
  // Bumped by the Space shortcut: the clock panel does what its main button does.
  const [toggleSignal, setToggleSignal] = useState(0)
  const toggleTimer = useCallback(() => setToggleSignal((n) => n + 1), [])

  // Closing or reloading the tab while a task's text is being edited: blur commits it before the page goes.
  useEffect(() => {
    const onHide = () => (document.activeElement as HTMLElement | null)?.blur?.()
    addEventListener('pagehide', onHide)
    return () => removeEventListener('pagehide', onHide)
  }, [])

  // What the 3D follows: the ambient channels only, analysed live. The radio is a YouTube iframe whose audio
  // can't be read (cross-origin), so while it plays the sphere keeps its idle breathing instead of a fake beat.
  const { getLevels } = ambient

  const addBreathTime = useCallback((ms: number) => addBreath(todayKey(), ms), [addBreath])
  const breath: BreathSetup = {
    prefs: prefs.breath,
    onChange: ambient.setBreath,
    muted: prefs.muted,
    audio: ambient.audio,
    onDuck: setDucked,
    onTime: addBreathTime,
  }

  const selectStation = (i: number) => {
    lofi.select(i)
    ambient.setLofiStation(((i % STATIONS.length) + STATIONS.length) % STATIONS.length)
  }

  // Accent, display font and their contrast colour: the same variables in both layouts.
  const themeStyle = { ...displayFont, '--accent': prefs.accent, '--on-accent': onAccent(prefs.accent) } as CSSProperties

  return {
    ambient,
    prefs,
    weather,
    now,
    today: todayKey(now),
    stats,
    timer,
    lofi,
    sleep,
    breath,
    selectStation,
    session,
    claim,
    tasks,
    synced,
    owner,
    immersive,
    getLevels,
    toggleSignal,
    toggleTimer,
    themeStyle,
  }
}

export type AppState = ReturnType<typeof useAppState>
