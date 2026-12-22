import { useCallback, useEffect, useRef, useState } from 'react'
import { accountPrefs, loadPrefs, MAX_SCENES, PREFS_KEY, samePrefs, savePrefs, SCENE_NAME_MAX, type Prefs, type Scene, type TextScale } from '@/features/prefs/prefs'
import type { BreathPrefs } from '@/features/break/setup'
import type { Chime } from '@/features/timer/alerts'
import { useLatest } from '@/shared/hooks/useLatest'
import { CHANNEL_IDS, type ChannelId } from './channels'
import { createEngine, type Engine } from './engine'
import { bandLevels } from './levels'
import { freeName, type Mix } from './mixLink'

/**
 * iOS plays Web Audio as 'ambient' sound by default: silenced by the ring/silent switch, and only audible once a
 * video (the radio) has switched the page to media playback. Once the user turns a sound on it is media they chose
 * to hear. Not before: a playback session stops other apps' music, which nobody wants from just opening the page.
 */
function playback() {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
  if (session && session.type !== 'playback') session.type = 'playback'
}

export function useAmbient() {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs)
  const engineRef = useRef<Engine | null>(null)
  const ctxRef = useRef<AudioContext | null>(null)
  const freq = useRef<Uint8Array<ArrayBuffer> | null>(null)
  const prefsRef = useLatest(prefs)

  // What came from another tab, and as an account would keep it: that tab stores it and sends it, not this one.
  const taken = useRef<Prefs | null>(null)
  const fromTab = useRef<string | null>(null)
  useEffect(() => {
    if (prefs === taken.current) return
    fromTab.current = null
    savePrefs(prefs)
  }, [prefs])
  // Changed in another tab: taken in, or this one's next change would write over it. What sounds stays each tab's own.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== PREFS_KEY || !e.newValue) return
      const theirs = loadPrefs()
      const p = prefsRef.current
      if (samePrefs(p, theirs)) return
      taken.current = { ...theirs, volumes: p.volumes, variants: p.variants, muted: p.muted }
      fromTab.current = JSON.stringify(accountPrefs(taken.current))
      setPrefs(taken.current)
    }
    addEventListener('storage', onStorage)
    return () => removeEventListener('storage', onStorage)
  }, [prefsRef])

  useEffect(() => {
    if (typeof AudioContext === 'undefined') return
    // Engine is created once, from the prefs at mount; later changes are pushed through setVolume/setVariant.
    const initial = prefsRef.current
    if (CHANNEL_IDS.some((id) => initial.volumes[id] > 0)) playback()
    let ctx: AudioContext
    try {
      ctx = new AudioContext()
    } catch {
      return // no audio device, or too many tabs with one: the app goes on in silence
    }
    const engine = createEngine(ctx, initial.variants)
    for (const id of CHANNEL_IDS) engine.setVolume(id, initial.volumes[id])
    engine.setMuted(initial.muted)
    ctxRef.current = ctx
    engineRef.current = engine
    freq.current = new Uint8Array(engine.analyser.frequencyBinCount)

    // Browsers keep audio suspended until a user gesture, and the OS can suspend it again later (sleep, a headset
    // change, a call, a phone tab in the background). Every gesture and every return to the tab wakes it; resume()
    // does nothing when it is already running.
    const wake = () => {
      engine.resume().catch(() => {})
    }
    const onVisible = () => document.visibilityState === 'visible' && wake()
    // A touch only counts as a gesture when the finger lifts (pointerup / touchend), not on pointerdown: listening
    // to pointerdown alone left phones silent until something else (the radio's play button) unlocked audio.
    const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const
    for (const g of GESTURES) addEventListener(g, wake)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      for (const g of GESTURES) removeEventListener(g, wake)
      document.removeEventListener('visibilitychange', onVisible)
      ctx.close().catch(() => {})
    }
  }, [prefsRef])

  const setVolume = useCallback((ch: ChannelId, v: number) => {
    if (v > 0) playback()
    engineRef.current?.setVolume(ch, v)
    setPrefs((p) => ({ ...p, volumes: { ...p.volumes, [ch]: v } }))
  }, [])

  const setVariant = useCallback((ch: ChannelId, id: string) => {
    engineRef.current?.setVariant(ch, id)
    setPrefs((p) => ({ ...p, variants: { ...p.variants, [ch]: id } }))
  }, [])

  const setSlots = useCallback((slots: ChannelId[]) => {
    // A channel taken off the mixer fades out instead of playing on where it can't be turned down.
    const { slots: before, volumes } = prefsRef.current
    const gone = before.filter((id) => !slots.includes(id) && volumes[id] > 0)
    for (const id of gone) engineRef.current?.setVolume(id, 0)
    setPrefs((p) => ({ ...p, slots, volumes: { ...p.volumes, ...Object.fromEntries(gone.map((id) => [id, 0])) } }))
  }, [prefsRef])

  const setMuted = useCallback((muted: boolean) => {
    engineRef.current?.setMuted(muted)
    setPrefs((p) => ({ ...p, muted }))
  }, [])

  /** The sleep timer's level: only what is heard changes, never the saved volumes. */
  const setFade = useCallback((level: number) => engineRef.current?.setFade(level), [])

  const saveScene = useCallback((name: string) => {
    const clean = name.trim().slice(0, SCENE_NAME_MAX)
    if (!clean) return
    setPrefs((p) => {
      const scene: Scene = { name: clean, volumes: p.volumes, variants: p.variants }
      const rest = p.scenes.filter((s) => s.name !== clean)
      return { ...p, scenes: [...rest, scene].slice(-MAX_SCENES) }
    })
  }, [])

  /** Saves a mix that came from a link. Unlike saveScene it never replaces or drops one: false when there is no room. */
  const addScene = useCallback(
    (name: string, { volumes, variants }: Mix): boolean => {
      if (prefsRef.current.scenes.length >= MAX_SCENES) return false
      setPrefs((p) => ({ ...p, scenes: [...p.scenes, { name: freeName(name, p.scenes), volumes, variants }] }))
      return true
    },
    [prefsRef],
  )

  const applyMix = useCallback(({ volumes, variants }: Mix) => {
    if (CHANNEL_IDS.some((id) => volumes[id] > 0)) playback()
    for (const id of CHANNEL_IDS) {
      engineRef.current?.setVariant(id, variants[id])
      engineRef.current?.setVolume(id, volumes[id])
    }
    setPrefs((p) => ({ ...p, volumes, variants }))
  }, [])

  const applyScene = useCallback(
    (name: string) => {
      const scene = prefsRef.current.scenes.find((s) => s.name === name)
      if (!scene) return
      applyMix(scene)
      // Picking a mix means wanting to hear it, also where the sound was left muted (the sleep timer does).
      setMuted(false)
    },
    [prefsRef, applyMix, setMuted],
  )

  const deleteScene = useCallback((name: string) => setPrefs((p) => ({ ...p, scenes: p.scenes.filter((s) => s.name !== name) })), [])

  /** Prefs that came from the account; the live sound (volumes, variants, mute) stays as this device has it. */
  const adoptPrefs = useCallback(
    (next: Prefs) => {
      // A channel that loses its square fades out, as in setSlots. One playing without a square (from a saved or shared
      // mix) plays on: both shells list it after the squares.
      const { slots, volumes } = prefsRef.current
      const gone = slots.filter((id) => !next.slots.includes(id) && volumes[id] > 0)
      for (const id of gone) engineRef.current?.setVolume(id, 0)
      setPrefs((p) => ({
        ...next,
        volumes: { ...p.volumes, ...Object.fromEntries(gone.map((id) => [id, 0])) },
        variants: p.variants,
        muted: p.muted,
        notify: p.notify,
        weather: p.weather,
      }))
    },
    [prefsRef],
  )

  const setLofiVolume = useCallback((v: number) => setPrefs((p) => ({ ...p, lofiVolume: v })), [])
  const setFont = useCallback((font: string) => setPrefs((p) => ({ ...p, font })), [])
  const setChimeVolume = useCallback((chimeVolume: number) => setPrefs((p) => ({ ...p, chimeVolume })), [])
  const setChimeSound = useCallback((chimeSound: Chime) => setPrefs((p) => ({ ...p, chimeSound })), [])
  const setNotify = useCallback((notify: boolean) => setPrefs((p) => ({ ...p, notify })), [])
  const setWeather = useCallback((weather: boolean) => setPrefs((p) => ({ ...p, weather })), [])
  const setKeys = useCallback((keys: boolean) => setPrefs((p) => ({ ...p, keys })), [])
  const setBreakGame = useCallback((breakGame: boolean) => setPrefs((p) => ({ ...p, breakGame })), [])
  const setBreath = useCallback((patch: Partial<BreathPrefs>) => setPrefs((p) => ({ ...p, breath: { ...p.breath, ...patch } })), [])
  const setCalm = useCallback((calm: boolean) => setPrefs((p) => ({ ...p, calm })), [])
  const setXmas = useCallback((xmas: boolean) => setPrefs((p) => ({ ...p, xmas })), [])
  const setTextScale = useCallback((textScale: TextScale) => setPrefs((p) => ({ ...p, textScale })), [])
  const setAccent = useCallback((accent: string) => setPrefs((p) => ({ ...p, accent })), [])
  const setLofiStation = useCallback((lofiStation: number) => setPrefs((p) => (p.lofiStation === lofiStation ? p : { ...p, lofiStation })), [])
  const setPodcastUrl = useCallback((podcastUrl: string) => setPrefs((p) => ({ ...p, podcastUrl })), [])

  /** The app's audio context, kept awake by every gesture, for sounds outside the mix (the breathing guide's tone). */
  const audio = useCallback(() => {
    playback()
    return ctxRef.current
  }, [])

  const getLevels = useCallback(() => {
    const engine = engineRef.current
    const ctx = ctxRef.current
    if (!engine || !ctx || !freq.current || ctx.state !== 'running') return null
    engine.analyser.getByteFrequencyData(freq.current)
    return bandLevels(freq.current, ctx.sampleRate, engine.analyser.fftSize)
  }, [])

  return {
    prefs,
    adoptPrefs,
    fromTab,
    setVolume,
    setVariant,
    setSlots,
    setMuted,
    setFade,
    saveScene,
    applyScene,
    applyMix,
    addScene,
    deleteScene,
    setLofiVolume,
    setFont,
    setChimeVolume,
    setChimeSound,
    setNotify,
    setCalm,
    setXmas,
    setBreakGame,
    setKeys,
    setWeather,
    setBreath,
    audio,
    setTextScale,
    setLofiStation,
    setPodcastUrl,
    setAccent,
    getLevels,
  }
}

export type Ambient = ReturnType<typeof useAmbient>
