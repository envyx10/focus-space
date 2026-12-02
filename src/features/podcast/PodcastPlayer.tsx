import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useT } from '@/i18n'
import { parsePodcastUrl, type PodcastEmbed } from './podcastUrl'
import './podcast.css'

type Props = { url: string; onUrl: (url: string) => void }

// Spotify and Apple embeds have fixed heights (a single song gets Spotify's compact player); YouTube keeps its 16:9 video.
const height = (e: PodcastEmbed) => (e.kind === 'spotify' ? (e.src.includes('/embed/track/') ? 152 : 352) : e.kind === 'apple' ? (e.src.includes('?i=') ? 175 : 450) : undefined)

const YT_ORIGIN = 'https://www.youtube-nocookie.com'
const ytCommand = (frame: HTMLIFrameElement | null, msg: object) => frame?.contentWindow?.postMessage(JSON.stringify(msg), YT_ORIGIN)

/** A link field and, once a valid link is saved, the service's own embedded player (video included). */
export default function PodcastPlayer({ url, onUrl }: Props) {
  const t = useT()
  const embed = url ? parsePodcastUrl(url) : null
  const [editing, setEditing] = useState(!embed)
  const [draft, setDraft] = useState(url)
  const [error, setError] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  // YouTube keeps its title, controls and "more videos" up while the pointer is over the video. While it plays,
  // a clear shield takes the pointer instead so they fade out; clicking the shield pauses and gives them back.
  const [ytPlaying, setYtPlaying] = useState(false)
  const youtube = embed?.kind === 'youtube' && !editing

  useEffect(() => {
    if (!youtube) return
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== YT_ORIGIN || e.source !== frame.current?.contentWindow || typeof e.data !== 'string') return
      let data: { event?: string; info?: { playerState?: number } | number }
      try {
        data = JSON.parse(e.data)
      } catch {
        return
      }
      const state = data.event === 'onStateChange' ? data.info : typeof data.info === 'object' ? data.info.playerState : undefined
      // 1 = playing, 3 = buffering (still "on"); anything else (paused, ended, cued) shows YouTube's UI again.
      if (typeof state === 'number') setYtPlaying(state === 1 || state === 3)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [youtube])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!parsePodcastUrl(draft)) return setError(true)
    setError(false)
    setEditing(false)
    onUrl(draft.trim())
  }

  return (
    <div className="pod">
      {embed && !editing ? (
        <>
          <div className="pod-video">
            <iframe
              key={embed.src}
              ref={frame}
              className={`pod-frame pod-${embed.kind}`}
              src={youtube ? `${embed.src}&origin=${encodeURIComponent(location.origin)}` : embed.src}
              // Ask YouTube to report play/pause (the IFrame API's own handshake).
              onLoad={() => youtube && ytCommand(frame.current, { event: 'listening', id: 1, channel: 'widget' })}
              height={height(embed)}
              title={t('podcast.frame')}
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write"
              allowFullScreen
              // YouTube refuses to play embeds that send no referrer (error 153).
              referrerPolicy="strict-origin-when-cross-origin"
            />
            {youtube && ytPlaying && (
              <button
                className="pod-shield"
                aria-label={t('podcast.pause')}
                onClick={() => ytCommand(frame.current, { event: 'command', func: 'pauseVideo', args: [] })}
              />
            )}
          </div>
          <div className="pod-actions">
            <button onClick={() => setEditing(true)}>{t('podcast.change')}</button>
            <button
              onClick={() => {
                onUrl('')
                setDraft('')
                setEditing(true)
              }}
            >
              {t('podcast.remove')}
            </button>
          </div>
        </>
      ) : (
        <form className="pod-form" onSubmit={submit} noValidate>
          <input
            type="url"
            inputMode="url"
            value={draft}
            onChange={(e) => (setDraft(e.target.value), setError(false))}
            placeholder={t('podcast.placeholder')}
            aria-label={t('podcast.placeholder')}
            aria-invalid={error || undefined}
            aria-describedby={error ? 'pod-error' : undefined}
          />
          <button type="submit">{t('podcast.load')}</button>
          {error && (
            <p id="pod-error" className="pod-error" role="alert">
              {t('podcast.invalid')}
            </p>
          )}
        </form>
      )}
    </div>
  )
}
