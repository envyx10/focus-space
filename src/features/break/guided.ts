import { useCallback, useEffect, useRef, useState } from 'react'
import type { Lang } from '@/i18n'
import { useLatest } from '@/shared/hooks/useLatest'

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
 * Whether a guided session is holding the radio off (playing or paused, until it ends, fails or is left), for the
 * radio to step aside: it lives in another React tree. shortcut: a module-level signal like `breathing`, fine for one
 * guide; a context if guides ever multiply.
 */
const listeners = new Set<(on: boolean) => void>()
let sessionOn = false
export function setGuidedSession(on: boolean) {
  if (on === sessionOn) return
  sessionOn = on
  listeners.forEach((l) => l(on))
}
export function onGuidedSession(l: (on: boolean) => void) {
  listeners.add(l)
  return () => void listeners.delete(l)
}

export type GuidedState = 'loading' | 'playing' | 'paused' | 'done' | 'error'

type Events = {
  state: (s: GuidedState) => void
  /** Seconds played and the track's length (0 while unknown). */
  time: (at: number, total: number) => void
}
type Player = {
  /** Plays from where it is: resumes a pause, or replays a finished track from its position. */
  play: () => void
  pause: () => void
  seek: (sec: number) => void
  destroy: () => void
}

/** A plain <audio> element: no Web Audio, the CDN sends no CORS headers so it could not be analysed anyway. */
function audioPlayer(url: string, on: Events): Player {
  const a = new Audio()
  const length = () => (Number.isFinite(a.duration) ? a.duration : 0)
  // play() rejects when it is interrupted by a stop or the file fails; onerror already covers the failure.
  const play = () => void a.play()?.catch(() => {})
  a.preload = 'none'
  a.onplaying = () => on.state('playing')
  a.onpause = () => !a.ended && on.state('paused')
  a.onended = () => on.state('done')
  a.onerror = () => on.state('error')
  a.ontimeupdate = a.onloadedmetadata = () => on.time(a.currentTime || 0, length())
  a.src = url
  play()
  return {
    play,
    pause: () => a.pause(),
    seek: (sec) => {
      a.currentTime = sec
      on.time(sec, length())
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
  seekTo: (ms: number) => void
  getDuration: (fn: (ms: number) => void) => void
}
type ScApi = { Widget: ((iframe: HTMLIFrameElement) => ScWidget) & { Events: Record<string, string> } }

/**
 * SoundCloud's page focuses itself when it starts playing, even inert, and every key would then go to a player nobody
 * sees: Esc would not leave zen mode. The window blurs when that happens; the focus goes back to where it was.
 */
function keepFocusFrom(iframe: HTMLIFrameElement): () => void {
  let last = document.activeElement
  const onFocus = (e: FocusEvent) => {
    if (e.target instanceof HTMLElement && e.target !== iframe) last = e.target
  }
  const onBlur = () => {
    // the frame becomes the active element just after the window's blur
    setTimeout(() => {
      if (document.activeElement !== iframe) return
      iframe.blur()
      window.focus()
      if (last instanceof HTMLElement && last !== document.body && last.isConnected) last.focus({ preventScroll: true })
    })
  }
  document.addEventListener('focusin', onFocus)
  window.addEventListener('blur', onBlur)
  return () => {
    document.removeEventListener('focusin', onFocus)
    window.removeEventListener('blur', onBlur)
  }
}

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
      else fail()
    }
    // Not kept, so the next pick tries again.
    const fail = () => {
      scApi = null
      s.remove()
      reject(new Error('SoundCloud API failed to load'))
    }
    s.onerror = fail
    document.head.append(s)
  })
  return scApi
}

/** How long a SoundCloud track may take to start before the guide gives up and falls back to the pace. */
const SC_TIMEOUT_MS = 20000

/** SoundCloud's official embedded player, hidden offscreen like the radio's YouTube player. */
function soundCloudPlayer(url: string, on: Events): Player {
  // Once destroyed (left, or given up on), nothing the widget does later reaches the guide.
  let dead = false
  let widget: ScWidget | null = null
  const iframe = document.createElement('iframe')
  iframe.title = 'SoundCloud'
  iframe.allow = 'autoplay'
  iframe.setAttribute('aria-hidden', 'true')
  iframe.tabIndex = -1
  iframe.inert = true
  iframe.style.cssText = 'position:fixed;left:-400px;top:0;width:300px;height:166px;opacity:0;pointer-events:none;border:0'
  const params = new URLSearchParams({ url, auto_play: 'true', visual: 'false', show_artwork: 'false', sharing: 'false', download: 'false' })
  iframe.src = `https://w.soundcloud.com/player/?${params}`
  document.body.append(iframe)
  const releaseFocus = keepFocusFrom(iframe)

  const emit = (s: GuidedState) => !dead && on.state(s)
  const timeout = setTimeout(() => emit('error'), SC_TIMEOUT_MS)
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
      w.bind(E.PLAY, () => (clearTimeout(timeout), emit('playing')))
      w.bind(E.PAUSE, () => emit('paused'))
      w.bind(E.FINISH, () => emit('done'))
      w.bind(E.ERROR, () => emit('error'))
      w.bind(E.PLAY_PROGRESS, (e) => !dead && on.time((e?.currentPosition ?? 0) / 1000, total))
    })
    .catch(() => emit('error'))

  return {
    play: () => widget?.play(),
    pause: () => widget?.pause(),
    seek: (sec) => {
      widget?.seekTo(sec * 1000)
      on.time(sec, total)
    },
    destroy: () => {
      dead = true
      clearTimeout(timeout)
      widget?.pause()
      releaseFocus()
      iframe.remove()
    },
  }
}

/**
 * One guided track at a time. Nothing is requested from the publishers until a session is picked; it stops on
 * unmount and when the language changes. A finished track stays loaded so it can be replayed or scrubbed back; a
 * failed one is released at once (a late start must not play over the radio).
 */
export function useGuided(lang: Lang) {
  const player = useRef<Player | null>(null)
  const [id, setId] = useState<GuidedId | null>(null)
  const [state, setState] = useState<GuidedState>('loading')
  const stateRef = useLatest(state)
  const [time, setTime] = useState({ at: 0, total: 0 })

  const release = () => {
    player.current?.destroy()
    player.current = null
    setGuidedSession(false)
  }

  const stop = useCallback(() => {
    release()
    setId(null)
    // No error or "done" left over for the next time the picker shows.
    setState('loading')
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
      setGuidedSession(true)
      const events: Events = {
        state: (s) => {
          setState(s)
          // Playing (again, after a replay) holds the radio off; the end lets it back; a failure also lets go of
          // the player, so a late start can't play over the radio.
          if (s === 'playing') setGuidedSession(true)
          else if (s === 'done') setGuidedSession(false)
          else if (s === 'error') release()
        },
        time: (at, total) => setTime({ at, total }),
      }
      player.current = g.track.kind === 'audio' ? audioPlayer(g.track.url, events) : soundCloudPlayer(g.track.url, events)
    },
    [lang],
  )

  /** Pause, resume, or replay a finished track from the start. */
  const toggle = useCallback(() => {
    const p = player.current
    if (!p) return
    if (stateRef.current === 'done') {
      p.seek(0)
      p.play()
    } else if (stateRef.current === 'playing') p.pause()
    else p.play()
  }, [stateRef])

  /** Jump to a second of the track: back to hear an instruction again, or forward. A finished track plays again. */
  const seek = useCallback(
    (sec: number) => {
      const p = player.current
      if (!p) return
      p.seek(Math.max(0, sec))
      if (stateRef.current === 'done') p.play()
    },
    [stateRef],
  )

  // Unmount (closing the guide, any path) and a language switch both end the session.
  useEffect(() => stop, [lang, stop])

  const session = (id && GUIDED[lang].find((g) => g.id === id)) || null
  return { id, session, state, time, start, stop, toggle, seek }
}
