import { useEffect, useRef, useState } from 'react'
import Sheet from '@/app/mobile/components/Sheet'
import { useI18n } from '@/i18n'
import { useLatest } from '@/shared/hooks/useLatest'
import Icon from '@/shared/ui/Icon'
import { breathAt, breathing, EXHALE_MS, INHALE_MS, type Breath } from './breath'
import { GUIDED, SOURCES, useGuided } from './guided'
import './styles/index.css'

type Props = {
  /** Break time left, shown the whole time so the guide never hides the timer. */
  remaining?: string
  /** The break is over: the guide stops and says so before closing. */
  ended?: boolean
  /** Opened as the panel's Breathe view: no header of its own, the panel's top bar stays to switch back. */
  mode?: boolean
  /** Zen: the shell's focus mode (fullscreen, only the sphere and the guide). Absent where the shell has none. */
  onZen?: () => void
  /** Zen is on: its button hides, the shell shows its own way out. */
  zen?: boolean
  onClose: () => void
}

const WHY = ['diaphragm', 'pace', 'exhale', 'nose', 'time'] as const

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** The sphere while a voice guides: a slow, neutral swell (12 s) that asks for no particular pace. */
const SWELL_MS = 12000
const swell = (ms: number) => 0.3 + 0.35 * (0.5 - Math.cos((2 * Math.PI * ms) / SWELL_MS) / 2)

/**
 * The track's position, draggable: back to hear an instruction again, or forward. The value follows the track while
 * untouched and the finger while dragged; the jump happens on release, so the player isn't asked to seek every pixel.
 */
function Scrubber({ at, total, onSeek, label }: { at: number; total: number; onSeek: (sec: number) => void; label: string }) {
  const [drag, setDrag] = useState<number | null>(null)
  const v = Math.min(drag ?? at, total)
  const commit = () => {
    if (drag === null) return
    onSeek(drag)
    setDrag(null)
  }
  return (
    <span className="br-scrub">
      <input
        type="range"
        min={0}
        max={total || 1}
        step={1}
        value={total ? v : 0}
        disabled={!total}
        aria-label={label}
        aria-valuetext={`${mmss(v)} / ${mmss(total)}`}
        style={{ ['--p' as string]: total ? v / total : 0 }}
        onChange={(e) => setDrag(Number(e.target.value))}
        onPointerUp={commit}
        // a touch that turned into a scroll: nothing was chosen, follow the track again
        onPointerCancel={() => setDrag(null)}
        onKeyUp={commit}
        onBlur={commit}
      />
      <span className="br-scrub-times" aria-hidden>
        <span>{mmss(v)}</span>
        <span>{total ? `-${mmss(total - v)}` : ''}</span>
      </span>
    </span>
  )
}

/** Guided diaphragmatic breathing: follow the sphere (or the square), nothing to press or score. */
export default function BreathGame({ remaining, ended = false, mode = false, onZen, zen = false, onClose }: Props) {
  const { t, lang } = useI18n()
  const guide = useGuided(lang)
  const source = SOURCES[lang]
  // A voice is guiding: the 4-6 pacer (cue, seconds, count) steps aside, the track sets its own natural pace.
  const voiced = guide.id !== null && guide.state !== 'error'
  const voicedRef = useLatest(voiced)
  const [breath, setBreath] = useState<Breath>(() => breathAt(0))
  const closeBtn = useRef<HTMLButtonElement>(null)
  const [why, setWhy] = useState(false)
  // Inside the phone shell the explanation opens in its bottom sheet (modal, drag to dismiss); desktop keeps its panel.
  const [phone] = useState(() => typeof document !== 'undefined' && !!document.querySelector('.m-app'))
  // The particle sphere breathes when it is running; otherwise a flat accent square does. Re-read every frame:
  // calm mode can take the sphere away (or bring it back) while the guide is open.
  const [sphere, setSphere] = useState(() => breathing.sphere)
  const secs = (breath.phase === 'in' ? INHALE_MS : EXHALE_MS) / 1000

  // Focus inside the panel so Esc reaches it (the Breathe view leaves focus on the button that opened it).
  useEffect(() => {
    if (!mode) closeBtn.current?.focus()
  }, [mode])

  // Picking a practice, or going back, removes the button just pressed: the focus moves to what took its place, or it
  // would fall to the page and Esc would no longer reach the guide. It also scrolls it into view in a short panel.
  const mainBtn = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLSpanElement>(null)
  const wasVoiced = useRef(voiced)
  useEffect(() => {
    if (wasVoiced.current === voiced) return
    wasVoiced.current = voiced
    if (document.activeElement !== document.body) return
    const next = voiced ? mainBtn.current : list.current?.querySelector('button')
    next?.focus()
  }, [voiced])

  // Space with nothing focused (as after entering zen) pauses the voice, like any player. Without this it would reach the
  // app's shortcut, which starts the timer and closes the guide mid-practice. In the capture phase, to be there first.
  const { stop, toggle } = guide
  useEffect(() => {
    if (!voiced) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.target !== document.body || e.ctrlKey || e.metaKey || e.altKey) return
      if (document.querySelector('[data-block-shortcuts], .m-sheet-root')) return
      e.preventDefault()
      if (!e.repeat) toggle()
    }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [voiced, toggle])

  // The break is over: a voice still guiding stops with it.
  useEffect(() => {
    if (ended) stop()
  }, [ended, stop])

  useEffect(() => {
    if (ended) return
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const b = breathAt(now - t0)
      breathing.size = voicedRef.current ? swell(now - t0) : b.size
      setBreath(b)
      setSphere(breathing.sphere)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      breathing.size = null
    }
  }, [ended, voicedRef])

  const whyBody = (
    <>
      <dl>
        {WHY.map((k) => (
          <div key={k}>
            <dt>{t(`break.why.${k}.t`)}</dt>
            <dd>{t(`break.why.${k}.b`)}</dd>
          </div>
        ))}
      </dl>
      <p className="br-why-note">{t('break.why.note')}</p>
      <p className="br-why-src">{t('break.why.src')}</p>
    </>
  )

  return (
    <div
      className={`br${sphere ? ' has-sphere' : ''}${mode ? ' is-mode' : ''}`}
      role={mode ? 'region' : 'dialog'}
      aria-label={t('break.title')}
      // Esc closes the explanation first, then the guide. In zen it is the app's: it leaves zen, the practice goes on.
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || (zen && !why)) return
        e.preventDefault()
        if (why) setWhy(false)
        else onClose()
      }}
    >
      {!mode && (
        <header className="br-head">
          <div>
            <div className="num">02</div>
            <div className="lbl">{t('break.title')}</div>
            <div className="br-left" aria-label={t('break.left', { time: remaining ?? '' })}>
              {remaining}
            </div>
          </div>
          <button ref={closeBtn} className="br-close" onClick={onClose} title={t('break.close')}>
            {t('break.closeShort')}
            <Icon name="close" />
          </button>
        </header>
      )}

      {ended ? (
        <p className="br-end" role="status">
          {t('break.ended')}
        </p>
      ) : (
        <div className="br-pad">
          <span className="br-stage" aria-hidden>
            {!sphere && <span className="br-square" style={{ ['--s' as string]: 0.2 + breath.size * 0.8 }} />}
          </span>
          {voiced ? (
            <div className="br-cue br-voice">
              <p>
                <span className="br-verb br-voice-title">{t(`guided.${guide.id}`)}</span>
                <span className="br-manner" role="status">
                  {guide.state === 'loading' ? t('guided.loading') : guide.state === 'done' ? t('guided.done') : '\u00a0'}
                </span>
              </p>
              <Scrubber at={guide.time.at} total={guide.time.total} onSeek={guide.seek} label={t('guided.seek')} />
              <span className="br-voice-ctl">
                <button
                  className="br-chip br-chip-icon"
                  onClick={() => guide.seek(guide.time.at - 15)}
                  disabled={!guide.time.total}
                  aria-label={t('guided.rewind')}
                  title={t('guided.rewind')}
                >
                  <Icon name="reset" />
                  {t('guided.rewindShort')}
                </button>
                <button ref={mainBtn} className="br-chip is-main" onClick={guide.toggle}>
                  <Icon name={guide.state === 'playing' ? 'pause' : 'play'} />
                  {guide.state === 'playing' ? t('guided.pause') : guide.state === 'done' ? t('guided.again') : t('guided.play')}
                </button>
                <button className="br-chip" onClick={guide.stop}>
                  {t('guided.back')}
                </button>
              </span>
              {/* The short credit, and the licence where there is one: it stays in zen, where the foot hides. */}
              <span className="br-voice-credit">
                <a href={source.url} target="_blank" rel="noreferrer">
                  {guide.session?.by ? `${guide.session.by} · ${source.name}` : source.name}
                </a>
                {source.license && (
                  <>
                    {' · '}
                    <a href={source.license.url} target="_blank" rel="noreferrer">
                      {source.license.name}
                    </a>
                  </>
                )}
              </span>
            </div>
          ) : (
            <div className="br-cue">
              <p aria-live="polite">
                <span className="br-verb">{t(breath.phase === 'in' ? 'break.inhale' : 'break.exhale')}</span>
                <span className="br-manner">{t(breath.phase === 'in' ? 'break.inhaleHow' : 'break.exhaleHow')}</span>
              </p>
              {/* One square per second of this phase (4 in, 6 out), lit as the seconds pass: the clock's colon square. */}
              <span className="br-secs" aria-hidden>
                {Array.from({ length: secs }, (_, i) => (
                  <i key={i} className={i < secs - breath.left + 1 ? 'on' : undefined} />
                ))}
              </span>
              {/* Three short voice-guided practices, one joined bar like the panel's mode switch. */}
              <div className="br-guided" role="group" aria-label={t('guided.group')}>
                {guide.state === 'error' && (
                  <p className="br-guided-err" role="status">
                    {t('guided.error')}
                  </p>
                )}
                <span ref={list} className="br-guided-list">
                  {GUIDED[lang].map((g) => (
                    <button key={g.id} className="br-guided-opt" onClick={() => guide.start(g.id)}>
                      <Icon name="play" />
                      <span className="br-guided-name">{t(`guided.${g.id}`)}</span>{' '}
                      <span className="br-guided-min">{t('guided.min', { n: g.min })}</span>
                    </button>
                  ))}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      <footer className="br-foot">
        {voiced ? (
          <div className="br-how">
            <p className="br-how-lead">{t('guided.howLead')}</p>
            <p className="br-hint">
              {t('guided.credit', { name: source.name })} {t('guided.note')}
            </p>
          </div>
        ) : (
          <div className="br-how">
            <p className="br-how-lead">{t('break.howLead')}</p>
            <p className="br-hint">{t('break.how')}</p>
          </div>
        )}
        <div className="br-side">
          {!voiced && (
            <p className="br-score">
              <b>{breath.count}</b>
              <span>{t('break.breaths')}</span>
            </p>
          )}
          {onZen && !zen && (
            <button className="br-why-btn" onClick={onZen} title={t('guided.zenHint')}>
              {t('guided.zen')}
              <Icon name="fullscreen" />
            </button>
          )}
          {!voiced && (
            <button className="br-why-btn" aria-expanded={why} aria-controls="br-why" onClick={() => setWhy(!why)}>
              {t('break.why')}
              <Icon name={phone ? 'next' : why ? 'close' : 'up'} />
            </button>
          )}
        </div>
      </footer>

      {why && !phone && (
        <section id="br-why" className="br-why" aria-label={t('break.whyTitle')}>
          <header className="br-why-head">
            <h3>{t('break.whyTitle')}</h3>
            <button className="br-why-x" aria-label={t('break.whyClose')} title={t('break.whyClose')} onClick={() => setWhy(false)}>
              <Icon name="close" />
            </button>
          </header>
          {whyBody}
        </section>
      )}
      {phone && (
        <Sheet open={why} onClose={() => setWhy(false)} title={t('break.whyTitle')}>
          <div id="br-why" className="br-why-sheet">
            {whyBody}
          </div>
        </Sheet>
      )}
    </div>
  )
}
