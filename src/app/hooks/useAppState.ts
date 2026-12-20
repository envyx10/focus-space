import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { useAmbient } from '@/features/audio/useAmbient'
import { useClaimGate } from '@/features/auth/useClaim'
import { onVoice } from '@/features/break/guided'
import { useSession } from '@/features/auth/useSession'
import { STATIONS, useYouTubeLofi } from '@/features/lofi/useYouTubeLofi'
import { onAccent } from '@/features/prefs/accent'
import { usePrefsSync } from '@/features/prefs/usePrefsSync'
import { addFocus, loadStats, saveStats } from '@/features/stats/stats'
import { accountUsedHere, useTaskRepo } from '@/features/tasks/hooks/useTaskRepo'
import { useTasks } from '@/features/tasks/hooks/useTasks'
import { usePruneImages } from '@/features/tasks/editor/usePruneImages'
import { todayKey } from '@/features/timer/timerStore'
import { useTimer } from '@/features/timer/useTimer'
import { useTypeface } from '@/features/visual/useTypeface'
import { useLatest } from '@/shared/hooks/useLatest'
import { useWeather } from '@/features/weather/useWeather'
import { useImmersive } from './useImmersive'
import { useNow } from './useNow'

/**
 * Everything both layouts share: preferences and sound, the timer, tasks, the account and the clock. The desktop grid
 * and the phone shell are two views over this one state.
 */
export function useAppState() {
  const ambient = useAmbient()
  const { prefs } = ambient
  const weather = useWeather()
  const now = useNow()
  const [stats, setStats] = useState(loadStats)
  useEffect(() => saveStats(stats), [stats])

  const timer = useTimer({
    // "Mute all" covers the end-of-phase chime too.
    chimeVolume: prefs.muted ? 0 : prefs.chimeVolume,
    chimeSound: prefs.chimeSound,
    notify: prefs.notify,
    onFocus: (ms, sessions) => setStats((s) => addFocus(s, todayKey(), ms, sessions)),
  })
  const lofi = useYouTubeLofi(prefs.lofiVolume, prefs.lofiStation, prefs.muted, ambient.setLofiStation)
  // A guided meditation's voice and the radio don't mix: the radio pauses while the voice plays, and comes back after
  // if it was the voice that paused it.
  const radio = useLatest(lofi)
  useEffect(() => {
    let paused = false
    return onVoice((on) => {
      const r = radio.current
      if (on && r.playing) {
        paused = true
        r.toggle()
      } else if (!on && paused) {
        paused = false
        if (!r.playing) r.toggle()
      }
    })
  }, [radio])
  const session = useSession()
  // The account only syncs once there's no question about its data pending (useClaim).
  const { claim, syncUser } = useClaimGate(session.user)
  const { repo, synced } = useTaskRepo(syncUser)
  usePrefsSync(syncUser?.id ?? null, prefs, ambient.adoptPrefs)
  const tasks = useTasks(repo)
  // Pasted images whose description was deleted or edited away are cleared once the list is in: a complete list only,
  // so never before the session is known, nor from the browser's own list where an account's tasks have been.
  usePruneImages(tasks.tasks, tasks.loaded && session.ready && (synced || !accountUsedHere()))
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
    selectStation,
    session,
    claim,
    tasks,
    synced,
    immersive,
    getLevels,
    toggleSignal,
    toggleTimer,
    themeStyle,
  }
}

export type AppState = ReturnType<typeof useAppState>
