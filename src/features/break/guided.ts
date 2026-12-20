import { useCallback, useEffect, useRef, useState } from 'react'
import type { Lang } from '@/i18n'

/**
 * Voice-guided mindfulness meditations, recorded by people (never TTS), from university mindfulness centres:
 * - English: UCLA Mindful (Mindful Awareness Research Center, UCLA Health), recorded by its director Diana Winston.
 *   CC BY-NC-ND 4.0, streamed from UCLA's own CDN exactly as published and credited wherever it plays.
 * - Spanish: the UC San Diego Center for Mindfulness (an MBSR teaching centre), guided by its instructors. All
 *   rights reserved by UC: never copied, only played through SoundCloud's official embedded player, which the
 *   publisher allows (the same terms the radio has with YouTube).
 * Natural-breath practices: they are not paced to the 4-6 breathing guide.
 */
export const UCLA_CDN = 'https://d1cy5zxxhbcbkk.cloudfront.net/guided-meditations/'
const UCSD_SC = 'https://soundcloud.com/ucsdmindfulness/'

export type GuidedSource = {
  /** Short credit under the player, linked to `url`. */
  name: string
  url: string
  /** The licence, when the work has an open one. */
  license?: { name: string; url: string }
}

export const SOURCES: Record<Lang, GuidedSource> = {
  en: {
    name: 'UCLA Mindful',
    url: 'https://www.uclahealth.org/programs/marc/free-guided-meditations/guided-meditations',
    license: { name: 'CC BY-NC-ND 4.0', url: 'https://creativecommons.org/licenses/by-nc-nd/4.0/' },
  },
  es: { name: 'UC San Diego Center for Mindfulness', url: 'https://cih.ucsd.edu/mindfulness/guided-audio-video' },
}

export type GuidedId = 'body' | 'breath' | 'hard' | 'breaths3' | 'feet' | 'affect'

type Track = { kind: 'audio'; url: string } | { kind: 'soundcloud'; url: string }

export type Guided = {
  id: GuidedId
  /** Length as the publisher lists it, until the track itself says otherwise. */
  min: number
  /** Who guides it, when the publisher names them. */
  by?: string
  track: Track
}

const ucla = (file: string): Track => ({ kind: 'audio', url: UCLA_CDN + file })
const ucsd = (slug: string): Track => ({ kind: 'soundcloud', url: UCSD_SC + slug })

/**
 * Three short practices per language, all breath or grounding for anxious moments: nothing long, nothing esoteric.
 * Shortest first.
 */
export const GUIDED: Record<Lang, readonly Guided[]> = {
  en: [
    { id: 'body', min: 3, by: 'Diana Winston', track: ucla('Body-Scan-Meditation.mp3') },
    { id: 'breath', min: 5, by: 'Diana Winston', track: ucla('01_Breathing_Meditation.mp3') },
    { id: 'hard', min: 7, by: 'Diana Winston', track: ucla('04_Meditation_for_Working_with_Difficulties.mp3') },
  ],
  es: [
    { id: 'breaths3', min: 3, track: ucsd('tres-respiraciones-relajantes') },
    { id: 'feet', min: 3, track: ucsd('plantas-de-los-pies') },
    { id: 'affect', min: 6, track: ucsd('respiracion-afectuosa') },
  ],
}

/**
 * Whether a guided session is on (picked and not yet over, pauses included), for the radio to step aside (it lives
 * in another React tree). shortcut: a module-level signal like `breathing`, fine for one guide; a context if guides
 * ever multiply.
 */
const listeners = new Set<(on: boolean) => void>()
let voiceOn = false
export function setVoice(on: boolean) {
  if (on === voiceOn) return
  voiceOn = on
  listeners.forEach((l) => l(on))
}
export function onVoice(l: (on: boolean) => void) {
  listeners.add(l)
  return () => void listeners.delete(l)
}

export type GuidedState = 'loading' | 'playing' | 'paused' | 'done' | 'error'

type Events = {
  state: (s: GuidedState) => void
  /** Seconds played and the track's length (0 while unknown). */
  time: (at: number, total: number) => void
}
type Player = { toggle: () => void; seek: (sec: number) => void; destroy: () => void }

/** A plain <audio> element: no Web Audio, the CDN sends no CORS headers so it could not be analysed anyway. */
function audioPlayer(url: string, on: Events): Player {
  const a = new Audio()
  a.preload = 'none'
  a.onplaying = () => on.state('playing')
  a.onpause = () => !a.ended && on.state('paused')
  a.onended = () => on.state('done')
  a.onerror = () => on.state('error')
  a.ontimeupdate = a.onloadedmetadata = () => on.time(a.currentTime || 0, Number.isFinite(a.duration) ? a.duration : 0)
  a.src = url
  // play() rejects when it is interrupted by a stop or the file fails; onerror already covers the failure.
  a.play()?.catch(() => {})
  return {
    toggle: () => (a.paused ? a.play()?.catch(() => {}) : a.pause()),
    seek: (sec) => {
      a.currentTime = sec
      on.time(sec, Number.isFinite(a.duration) ? a.duration : 0)
    },
    destroy: () => {
      a.onplaying = a.onpause = a.onended = a.onerror = a.ontimeupdate = a.onloadedmetadata = null
      a.pause()
      a.removeAttribute('src')
    },
  }
}

type ScWidget = {
  bind: (event: string, fn: (e?: { currentPosition: number }) => void) => void
  play: () => void
  pause: () => void
  isPaused: (fn: (paused: boolean) => void) => void
  seekTo: (ms: number) => void
  getDuration: (fn: (ms: number) => void) => void
}
type ScApi = { Widget: ((iframe: HTMLIFrameElement) => ScWidget) & { Events: Record<string, string> } }

let scApi: Promise<ScApi> | null = null
/** SoundCloud's Widget API, loaded once and only when a Spanish session is first picked. */
function loadSc(): Promise<ScApi> {
  scApi ??= new Promise<ScApi>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://w.soundcloud.com/player/api.js'
    s.async = true
    s.onload = () => {
      const sc = (window as unknown as { SC?: ScApi }).SC
      if (sc) resolve(sc)
      else reject(new Error('no SC'))
    }
    s.onerror = () => {
      scApi = null
      reject(new Error('SoundCloud API failed to load'))
    }
    document.head.append(s)
  })
  return scApi
}

/** How long a SoundCloud track may take to start before the guide gives up and falls back to the pace. */
const SC_TIMEOUT_MS = 20000

/** SoundCloud's official embedded player, hidden offscreen like the radio's YouTube player. */
function soundCloudPlayer(url: string, on: Events): Player {
  let dead = false
  let widget: ScWidget | null = null
  const iframe = document.createElement('iframe')
  iframe.title = 'SoundCloud'
  iframe.allow = 'autoplay'
  iframe.setAttribute('aria-hidden', 'true')
  iframe.tabIndex = -1
  iframe.style.cssText = 'position:fixed;left:-400px;top:0;width:300px;height:166px;opacity:0;pointer-events:none;border:0'
  const params = new URLSearchParams({ url, auto_play: 'true', visual: 'false', show_artwork: 'false', sharing: 'false', download: 'false' })
  iframe.src = `https://w.soundcloud.com/player/?${params}`
  document.body.append(iframe)

  const fail = () => !dead && on.state('error')
  const timeout = setTimeout(fail, SC_TIMEOUT_MS)
  let total = 0
  loadSc()
    .then((SC) => {
      if (dead) return
      const w = SC.Widget(iframe)
      widget = w
      const E = SC.Widget.Events
      w.bind(E.READY, () => {
        w.getDuration((ms) => (total = ms / 1000))
        // auto_play covers most browsers; play() again in case the first one was held back.
        w.play()
      })
      w.bind(E.PLAY, () => (clearTimeout(timeout), on.state('playing')))
      w.bind(E.PAUSE, () => on.state('paused'))
      w.bind(E.FINISH, () => on.state('done'))
      w.bind(E.ERROR, fail)
      w.bind(E.PLAY_PROGRESS, (e) => on.time((e?.currentPosition ?? 0) / 1000, total))
    })
    .catch(fail)

  return {
    toggle: () => widget?.isPaused((paused) => (paused ? widget?.play() : widget?.pause())),
    seek: (sec) => {
      widget?.seekTo(sec * 1000)
      on.time(sec, total)
    },
    destroy: () => {
      dead = true
      clearTimeout(timeout)
      widget?.pause()
      iframe.remove()
    },
  }
}

/**
 * One guided track at a time. Nothing is requested from the publishers until a session is picked; it stops on
 * unmount and when the language changes.
 */
export function useGuided(lang: Lang) {
  const player = useRef<Player | null>(null)
  const [id, setId] = useState<GuidedId | null>(null)
  const [state, setState] = useState<GuidedState>('loading')
  const [time, setTime] = useState({ at: 0, total: 0 })

  const release = () => {
    player.current?.destroy()
    player.current = null
    setVoice(false)
  }

  const stop = useCallback(() => {
    release()
    setId(null)
  }, [])

  const start = useCallback(
    (next: GuidedId) => {
      release()
      const g = GUIDED[lang].find((x) => x.id === next)
      if (!g) return
      setId(next)
      setState('loading')
      setTime({ at: 0, total: 0 })
      // The session holds the radio off from the pick to the end, pauses included.
      setVoice(true)
      const events: Events = {
        state: (s) => {
          setState(s)
          if (s === 'done' || s === 'error') setVoice(false)
        },
        time: (at, total) => setTime({ at, total }),
      }
      player.current = g.track.kind === 'audio' ? audioPlayer(g.track.url, events) : soundCloudPlayer(g.track.url, events)
    },
    [lang],
  )

  const toggle = useCallback(() => player.current?.toggle(), [])
  /** Jump to a second of the track: back to hear an instruction again, or forward. */
  const seek = useCallback((sec: number) => player.current?.seek(Math.max(0, sec)), [])

  // Unmount (closing the guide, any path) and a language switch both end the session.
  useEffect(() => stop, [lang, stop])

  const session = id ? (GUIDED[lang].find((g) => g.id === id) ?? null) : null
  return { id, session, state, time, start, stop, toggle, seek }
}
