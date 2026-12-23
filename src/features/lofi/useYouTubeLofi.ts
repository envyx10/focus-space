import { useCallback, useEffect, useRef, useState } from 'react'
import { useLatest } from '@/shared/hooks/useLatest'

// Live streams, in order. Lofi Girl's streams refuse embedding (YouTube error 150), so they aren't listed.
// Checked 2026-10-30: Chillhop "lofi hip hop radio", Chillhop Radio, "1 A.M Study Session".
export type Station = { id: string; name: string; title: string; xmas?: true }
export const STATIONS: Station[] = [
  { id: '7NOSDKb0HlU', name: 'Chillhop', title: 'beats to relax /\nstudy to' },
  { id: '5yx6BWlEVcY', name: 'Chillhop Radio', title: 'chill beats /\nall day' },
  // 2026-12-17: "1 A.M Study Session" (lTRiuFIWV54) turned out to be a one-hour video that stops; replaced by this live stream.
  { id: 'EGt2aHYidqs', name: 'Homework Radio', title: 'late night /\nstudy session' },
  // Added 2026-11-04, one per mood; all report playableInEmbed:true.
  { id: 'blAFxjhg62k', name: 'Coffee Shop Radio', title: 'jazzy beats /\ncoffee shop' },
  { id: 'i6WzngxTnBA', name: 'Chillhop Late Night', title: 'dreamy beats /\nlate night vibes' },
  { id: 'uWzSqdcfPZw', name: 'STEEZYASFUCK', title: 'slow beats /\nto sleep to' },
  { id: 'zBRFf8gAsR8', name: 'Calm Lofi Room', title: 'rain & waves /\nrainy café' },
  { id: 'Fo5BDohM9Fo', name: 'bits & hits', title: 'rpg beats /\ngaming lofi' },
  { id: 'TfmECBzmOn4', name: 'Lofi Fruits', title: 'upbeat lofi /\nhip hop radio' },
  // Added 2026-11-04; oEmbed returns 200, so embedding is allowed. A third-party 24/7 stream: if it goes down the radio skips to the next station.
  { id: 'wqayWHJciTk', name: 'kno Music', title: 'disney piano /\nbedtime' },
  // Added 2026-11-05: live and embeddable when checked (isLiveNow, playableInEmbed). Older city pop streams on YouTube are offline or block embedding.
  { id: 'vZ-Q7lM5Sv8', name: 'Citypop Radio', title: '80s japanese /\ncity pop disco' },
  // Added 2026-12-01: live and embeddable when checked (isLiveNow, playableInEmbed).
  { id: 'SBnxFo7CjGU', name: 'Smooth Mood', title: 'chill r&b /\nsmooth soul mix' },
  // New Retro FM's old stream (_NQRxGe90Gc) ended on 2026-12-17; this is its new one, live and embeddable when checked.
  { id: 'PrLBW_7hFtU', name: 'New Retro FM', title: 'synthwave /\nretrowave radio' },
  // Christmas special, added 2026-12-03: 24/7 streams of real recordings (no AI-generated music), live and embeddable when checked.
  { id: 'DgHrhOzXIhg', name: 'Christmas Classics', title: 'classic christmas /\nall day', xmas: true },
  { id: 'SXaKVotoQXU', name: 'Christmas Carols', title: 'carols /\nsing along', xmas: true },
  { id: 'Je8k7_a9xHU', name: 'Christmas Hits', title: 'holiday hits /\nradio 24/7', xmas: true },
  // Added 2026-12-17: live and embeddable when checked. Regular stations, appended after the Christmas ones.
  { id: 'AhVevKf9amE', name: 'Rap Radio', title: 'us rap /\nunderground hip hop' },
  { id: '2vvDuMdk6LA', name: 'Krypton Urban', title: 'rap español /\ntrap, drill & boom bap' },
  // Added 2026-12-22: on air since 2024-08, live and embeddable when checked (isLiveNow, playableInEmbed).
  { id: '5_1OOKcawd8', name: 'Yellow Brick Cinema', title: 'zen music /\nmeditation & yoga' },
]
// The two groups, by the flag and not by position: stations are only ever appended, so a regular one added after
// the Christmas ones still belongs to the regular radio.
const XMAS = STATIONS.flatMap((s, i) => (s.xmas ? [i] : []))
const REGULAR = STATIONS.flatMap((s, i) => (s.xmas ? [] : [i]))
export const FIRST_XMAS = XMAS[0]
/** How many stations each group has: the radio's group switch shows both, so nobody misses the other one. */
export const GROUP_SIZE = { regular: REGULAR.length, xmas: XMAS.length }

/** The Christmas special's season, 1 December to 6 January: outside it the radio has no Christmas button. */
export function isXmasSeason(d: Date = new Date()): boolean {
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6)
}

/** The station list is two groups, the regular radio and the Christmas special; each has its own selector. */
export function stationGroup(i: number) {
  const xmas = !!STATIONS[i]?.xmas
  const list = xmas ? XMAS : REGULAR
  return { xmas, list, count: list.length, pos: Math.max(0, list.indexOf(i)) }
}

/** The station `d` steps away from `i`, wrapping inside its own group. */
export function stepStation(i: number, d: number) {
  const { list, count, pos } = stationGroup(i)
  return list[(((pos + d) % count) + count) % count]
}

const LAST_REGULAR_KEY = 'focus-space:radio:regular'

/**
 * The Christmas button: from the regular radio it goes to the first Christmas station and remembers where it was;
 * from a Christmas station it goes back to that regular station.
 */
export function toggleXmas(i: number): number {
  if (STATIONS[i]?.xmas) return lastRegular()
  try {
    localStorage.setItem(LAST_REGULAR_KEY, String(i))
  } catch {
    // no storage: the way back is the first regular station
  }
  return FIRST_XMAS
}

/** The regular station the Christmas button left (the first one if none was saved). */
function lastRegular(): number {
  try {
    const back = Number(localStorage.getItem(LAST_REGULAR_KEY))
    return REGULAR.includes(back) ? back : REGULAR[0]
  } catch {
    return REGULAR[0]
  }
}
const READY_TIMEOUT_MS = 8000
const RETRY_MS = 60_000
/** YT.PlayerState.PAUSED */
const PAUSED = 2

export type LofiStatus = 'loading' | 'ready' | 'unavailable'

type YTPlayer = {
  playVideo(): void
  pauseVideo(): void
  cueVideoById(id: string): void
  loadVideoById(id: string): void
  setVolume(v: number): void
  /** Missing, like the rest, until the player is ready. */
  destroy?(): void
}

type YTNamespace = {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string
      width: number
      height: number
      host: string
      playerVars: Record<string, number | string>
      events: {
        onReady: () => void
        onError: (e: { data: number }) => void
        onStateChange: (e: { data: number }) => void
      }
    },
  ) => YTPlayer
  PlayerState: { PLAYING: number }
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

let apiPromise: Promise<YTNamespace> | null = null

function loadApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  apiPromise ??= new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prev?.()
      resolve(window.YT!)
    }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.onerror = () => {
      apiPromise = null
      reject(new Error('YouTube API blocked'))
    }
    document.head.appendChild(s)
  })
  return apiPromise
}

/**
 * YouTube is only loaded when play is pressed for the first time: its script alone leaves cookies that last months, and
 * nobody has asked for the radio by opening the app.
 *
 * `onStation` hears every station change the radio makes by itself (a stream failing, the Christmas group dropping back
 * to the regular radio), so the saved station follows and a reload doesn't start on a dead stream again.
 */
export function useYouTubeLofi(volume: number, initialStation = 0, muted = false, onStation?: (i: number) => void) {
  const [status, setStatus] = useState<LofiStatus>('ready')
  const [playing, setPlaying] = useState(false)
  // A Christmas station saved last season starts on the regular radio once the season is over.
  const [station, setStation] = useState(() =>
    initialStation >= STATIONS.length ? REGULAR[0] : STATIONS[initialStation].xmas && !isXmasSeason() ? lastRegular() : initialStation,
  )
  // Only once it is ready: until then YouTube's object has none of its methods, and calling one threw inside an effect,
  // which took the whole app down (an account's volume arriving right after signing in).
  const player = useRef<YTPlayer | null>(null)
  const volumeRef = useLatest(muted ? 0 : volume)
  const stationRef = useLatest(station)
  const onStationRef = useLatest(onStation)
  useEffect(() => onStationRef.current?.(station), [station, onStationRef])
  const playingRef = useLatest(playing)
  // Streams that already failed in a row; when every station has failed the radio is unavailable.
  const failed = useRef(0)
  const retry = useRef<ReturnType<typeof setTimeout>>(undefined)
  // iOS ignores setVolume, so silence (muting everything, or the radio's own volume down to 0) must pause the
  // stream; bringing the sound back resumes only what the silence paused.
  const silent = muted || Math.round(volume * 100) === 0
  const silentRef = useLatest(silent)
  const pausedByMute = useRef(false)
  // 0 until play is pressed; bumped to try again after the player couldn't be loaded.
  const [attempt, setAttempt] = useState(0)
  // The user asked for sound: a stream that dies while playing hands over to the next one playing, not paused.
  const wanted = useRef(false)
  // Changing the stream under a playing player makes YouTube say "paused" before the new one starts: nobody paused it.
  const switching = useRef(false)
  const load = useCallback((id: string) => {
    switching.current = true
    player.current?.loadVideoById(id)
  }, [])

  useEffect(() => {
    if (!attempt) return
    let cancelled = false
    let made: YTPlayer | undefined
    switching.current = false
    const again = () => {
      setStatus('loading')
      setAttempt((n) => n + 1)
    }
    const host = document.createElement('div')
    // Offscreen player: only the audio matters. YouTube won't initialise players smaller than 200×200.
    host.setAttribute('aria-hidden', 'true')
    // ...and out of the Tab order: a hidden iframe must not take the keyboard focus (or pull it out of a dialog).
    host.inert = true
    host.style.cssText = 'position:fixed;left:-400px;top:0;width:200px;height:200px;opacity:0;pointer-events:none'
    const mount = document.createElement('div')
    host.appendChild(mount)
    document.body.appendChild(host)

    // Offline, or YouTube out of reach for a moment: tried again later. Too late to start by itself, though: whoever
    // pressed play has moved on.
    const giveUp = () => {
      wanted.current = false
      setStatus('unavailable')
      retry.current = setTimeout(again, RETRY_MS)
      addEventListener('online', again)
    }
    const timeout = setTimeout(giveUp, READY_TIMEOUT_MS)

    loadApi()
      .then((YT) => {
        if (cancelled) return
        const first = stationRef.current
        made = new YT.Player(mount, {
          videoId: STATIONS[first].id,
          width: 200,
          height: 200,
          // youtube-nocookie.com: no tracking cookies until the user presses play.
          host: 'https://www.youtube-nocookie.com',
          playerVars: { autoplay: 0, controls: 0, disablekb: 1, playsinline: 1, origin: location.origin },
          events: {
            onReady: () => {
              if (cancelled) return
              clearTimeout(timeout)
              clearTimeout(retry.current)
              removeEventListener('online', again)
              player.current = made ?? null
              player.current?.setVolume(Math.round(volumeRef.current * 100))
              // Changed while it was loading: it was made with the station before.
              if (stationRef.current !== first) player.current?.cueVideoById(STATIONS[stationRef.current].id)
              setStatus('ready')
              if (!wanted.current) return
              pausedByMute.current = silentRef.current
              if (!silentRef.current) player.current?.playVideo()
            },
            // An ended or embed-blocked stream errors after onReady: fall through to the next one.
            onError: () => {
              if (cancelled) return
              failed.current++
              const group = stationGroup(stationRef.current)
              // Every Christmas stream failing (they end after the season) drops back to the regular radio, which
              // then gets its own full round; the regular radio gives up after one round of its own stations.
              const fallBack = group.xmas && failed.current >= group.count
              if (fallBack) failed.current = 0
              if (fallBack || failed.current < group.count) {
                const next = fallBack ? lastRegular() : stepStation(stationRef.current, 1)
                setStation(next)
                if (wanted.current) load(STATIONS[next].id)
                else player.current?.cueVideoById(STATIONS[next].id)
              } else {
                setStatus('unavailable')
                // A network blip fails every station in a row: try again later instead of giving up until a reload.
                clearTimeout(retry.current)
                retry.current = setTimeout(() => {
                  failed.current = 0
                  setStatus('ready')
                }, RETRY_MS)
              }
            },
            onStateChange: (e) => {
              if (cancelled) return
              if (e.data === YT.PlayerState.PLAYING) failed.current = 0
              // Silenced while it was still loading its sound: it must not start now.
              if (e.data === YT.PlayerState.PLAYING && silentRef.current) {
                pausedByMute.current = true
                player.current?.pauseVideo()
                return
              }
              // Paused by someone else (the keyboard's media keys): it isn't wanted any more.
              const paused = e.data === PAUSED && !(switching.current && !silentRef.current)
              if (paused && !pausedByMute.current) wanted.current = false
              // Also when it was the keyboard's media keys that pressed play.
              if (e.data === YT.PlayerState.PLAYING) {
                switching.current = false
                wanted.current = true
              }
              setPlaying(e.data === YT.PlayerState.PLAYING)
            },
          },
        })
      })
      .catch(() => {
        if (cancelled) return
        clearTimeout(timeout)
        giveUp()
      })

    return () => {
      cancelled = true
      clearTimeout(timeout)
      clearTimeout(retry.current)
      removeEventListener('online', again)
      made?.destroy?.()
      player.current = null
      host.remove()
    }
  }, [attempt, load, stationRef, volumeRef, silentRef])

  useEffect(() => {
    player.current?.setVolume(Math.round((muted ? 0 : volume) * 100))
  }, [volume, muted])

  useEffect(() => {
    const p = player.current
    if (!p) return
    if (silent && playingRef.current) {
      pausedByMute.current = true
      p.pauseVideo()
    } else if (!silent && pausedByMute.current) {
      pausedByMute.current = false
      p.playVideo()
    }
  }, [playingRef, silent])

  const toggle = useCallback(() => {
    const p = player.current
    if (!p) {
      if (status === 'loading') return // on its way already
      wanted.current = true
      setStatus('loading')
      setAttempt((n) => n + 1)
      return
    }
    if (playing) {
      pausedByMute.current = false
      wanted.current = false
      p.pauseVideo()
    } else if (silentRef.current) {
      // Play pressed with no sound to hear: it would play out loud on iOS. It starts as soon as the sound comes back.
      pausedByMute.current = !pausedByMute.current
      wanted.current = pausedByMute.current
    } else {
      pausedByMute.current = false
      wanted.current = true
      p.playVideo()
    }
  }, [playing, silentRef, status])

  /** Play, whatever state the mute left it in: for when the sound has just been brought back to hear it. */
  const resume = useCallback(() => {
    wanted.current = true
    // Still nothing to hear (its own volume at 0): as in `toggle`, it waits for the sound instead of playing.
    pausedByMute.current = silentRef.current && !!player.current
    if (pausedByMute.current) return
    if (player.current) return player.current.playVideo()
    if (status === 'loading') return // on its way already: it plays when ready
    setStatus('loading')
    setAttempt((n) => n + 1)
  }, [silentRef, status])

  const select = useCallback((i: number) => {
    const next = ((i % STATIONS.length) + STATIONS.length) % STATIONS.length
    failed.current = 0
    setStation(next)
    // Keep playing if it was playing, or about to (still buffering the one before): loadVideoById starts at once,
    // cueVideoById waits for play.
    if (playingRef.current || (wanted.current && !silentRef.current)) load(STATIONS[next].id)
    else player.current?.cueVideoById(STATIONS[next].id)
  }, [load, playingRef, silentRef])

  return { status, playing, toggle, resume, station, select }
}

export type Lofi = ReturnType<typeof useYouTubeLofi>
