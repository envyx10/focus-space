import { useCallback, useEffect, useRef, useState } from 'react'
import type { Lang } from '@/i18n'

/**
 * Guided mindfulness meditations by UCLA Mindful (the Mindful Awareness Research Center, UCLA Health): English
 * recorded by its director Diana Winston, Spanish translations by Eric López, Ph.D. Licensed CC BY-NC-ND 4.0, so
 * they are streamed from UCLA's own CDN exactly as published (never trimmed, re-encoded or bundled) and credited
 * wherever they play. Natural-breath practices: they are not paced to the 4-6 breathing guide.
 * Source: https://www.uclahealth.org/programs/marc/free-guided-meditations/guided-meditations
 */
export const GUIDED_CDN = 'https://d1cy5zxxhbcbkk.cloudfront.net/guided-meditations/'
export const GUIDED_SOURCE = 'https://www.uclahealth.org/programs/marc/free-guided-meditations/guided-meditations'
export const GUIDED_LICENSE = 'https://creativecommons.org/licenses/by-nc-nd/4.0/'

export type GuidedId = 'breath' | 'body' | 'hard' | 'sound' | 'kind'

type Guided = {
  id: GuidedId
  /** File name on the CDN, per language: the two sets are separate recordings of different lengths. */
  file: Record<Lang, string>
  /** Length as UCLA lists it, until the audio's own metadata says otherwise. */
  min: Record<Lang, number>
}

/** Shortest and most grounding first: a body scan or the breath is what helps in the middle of anxiety. */
export const GUIDED: readonly Guided[] = [
  { id: 'body', file: { en: 'Body-Scan-Meditation.mp3', es: 'Spanish-bodyscan.mp3' }, min: { en: 3, es: 3 } },
  { id: 'breath', file: { en: '01_Breathing_Meditation.mp3', es: 'short-meditation-espanol.mp3' }, min: { en: 5, es: 5 } },
  {
    id: 'hard',
    file: { en: '04_Meditation_for_Working_with_Difficulties.mp3', es: 'Spanish-workingwithdifficulties.mp3' },
    min: { en: 7, es: 10 },
  },
  { id: 'sound', file: { en: '02_Breath_Sound_Body_Meditation.mp3', es: 'Spanish-breathsoundbody.mp3' }, min: { en: 12, es: 12 } },
  { id: 'kind', file: { en: '05_Loving_Kindness_Meditation.mp3', es: 'loving-kindness-espanol.mp3' }, min: { en: 9, es: 9 } },
]

export const guidedSrc = (id: GuidedId, lang: Lang) => GUIDED_CDN + GUIDED.find((g) => g.id === id)!.file[lang]

/**
 * Whether a guided session is on (picked and not yet over, pauses included), for the radio to step aside (it lives in another React tree).
 * shortcut: a module-level signal like `breathing`, fine for one guide; a context if guides ever multiply.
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

/**
 * One guided track at a time on a plain <audio> element (no Web Audio: the CDN sends no CORS headers, so it could
 * not be analysed anyway). Nothing is requested from UCLA until a session is picked; it stops on unmount and when
 * the language changes.
 */
export function useGuided(lang: Lang) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [id, setId] = useState<GuidedId | null>(null)
  const [state, setState] = useState<GuidedState>('loading')
  const [time, setTime] = useState({ at: 0, total: 0 })

  const release = () => {
    const a = audio.current
    audio.current = null
    if (!a) return
    a.onplaying = a.onpause = a.onended = a.onerror = a.ontimeupdate = a.onloadedmetadata = null
    a.pause()
    a.removeAttribute('src')
    setVoice(false)
  }

  const stop = useCallback(() => {
    release()
    setId(null)
  }, [])

  const start = useCallback(
    (next: GuidedId) => {
      release()
      const a = new Audio()
      a.preload = 'none'
      a.onplaying = () => setState('playing')
      a.onpause = () => !a.ended && setState('paused')
      a.onended = () => (setState('done'), setVoice(false))
      a.onerror = () => (setState('error'), setVoice(false))
      const tick = () => setTime({ at: a.currentTime || 0, total: Number.isFinite(a.duration) ? a.duration : 0 })
      a.ontimeupdate = a.onloadedmetadata = tick
      a.src = guidedSrc(next, lang)
      audio.current = a
      setId(next)
      setState('loading')
      setTime({ at: 0, total: 0 })
      // The session holds the radio off from the pick to the end, pauses included.
      setVoice(true)
      // play() rejects when it is interrupted by a stop or the file fails; onerror already covers the failure.
      a.play()?.catch(() => {})
    },
    [lang],
  )

  const toggle = useCallback(() => {
    const a = audio.current
    if (!a) return
    if (a.paused) a.play()?.catch(() => {})
    else a.pause()
  }, [])

  // Unmount (closing the guide, any path) and a language switch both end the session.
  useEffect(() => stop, [lang, stop])

  return { id, state, time, start, stop, toggle }
}
