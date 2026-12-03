import type { PointerEvent } from 'react'
import { useT } from '@/i18n'
import Icon from '@/shared/ui/Icon'
import { FIRST_XMAS, STATIONS, type LofiStatus } from './useYouTubeLofi'
import './lofi.css'
import { pad2 } from '@/shared/lib/format'

type Props = {
  status: LofiStatus
  playing: boolean
  volume: number
  onToggle: () => void
  onVolume: (v: number) => void
  station?: number
  onStation?: (i: number) => void
}

const STEP = 0.05
const round = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 100) / 100

export default function LofiBlock({ status, playing, volume, onToggle, onVolume, station = 0, onStation }: Props) {
  const t = useT()
  const pct = Math.round(volume * 100)
  const unavailable = status === 'unavailable'
  const current = STATIONS[station] ?? STATIONS[0]

  // Pointer position on the bar -> volume. Pointer capture keeps a drag going past either end of the bar.
  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    onVolume(round((e.clientX - r.left) / (r.width || 1)))
  }

  return (
    <div className={`pl${unavailable ? ' off' : ''}`}>
      {current.xmas && !unavailable && (
        <svg className="pl-hat" viewBox="0 0 80 56" aria-hidden="true">
          <defs>
            <linearGradient id="hat-red" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f0474b" />
              <stop offset="1" stopColor="#b01f2b" />
            </linearGradient>
            <radialGradient id="hat-fluff" cx="0.4" cy="0.35" r="0.75">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="1" stopColor="#e6e0ea" />
            </radialGradient>
          </defs>
          {/* body, leaning right with the tip drooping */}
          <path d="M11 44C14 20 30 5 50 5c12 0 20 8 22 21 1 6 2 12 2 18z" fill="url(#hat-red)" />
          {/* soft highlight and fold */}
          <path d="M17 42C19 24 31 11 46 9c-10 6-17 17-19 33z" fill="#fff" opacity=".18" />
          <path d="M52 44c0-14-3-27-12-34 14-1 26 8 28 22 .6 4 .8 8 .8 12z" fill="#7d1220" opacity=".16" />
          {/* fluffy brim */}
          <rect x="3" y="39" width="74" height="15" rx="7.5" fill="url(#hat-fluff)" />
          <path d="M9 52c10 2 52 2 62 0" stroke="#cfc7d6" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity=".7" />
          {/* pompom */}
          <circle cx="71" cy="26" r="8.5" fill="url(#hat-fluff)" />
          <circle cx="68.5" cy="23.5" r="2.2" fill="#fff" opacity=".9" />
        </svg>
      )}
      <div className="pl-row">
        <span className="pl-label">{t('lofi.radio')}</span>
        <span>
          {unavailable ? t('lofi.unavailable') : status === 'loading' ? t('lofi.loading') : playing ? t('lofi.playing') : t('lofi.paused')}
          {onStation && !unavailable && (
            <button
              className={`pl-station pl-xmas${current.xmas ? ' on' : ''}`}
              aria-pressed={!!current.xmas}
              title={t('lofi.xmasHint')}
              onClick={() => onStation(current.xmas ? 0 : FIRST_XMAS)}
            >
              <span>{t('lofi.xmas')}</span>
            </button>
          )}
          {onStation && !unavailable && (
            <button
              className="pl-station"
              aria-label={t('lofi.station', { name: current.name })}
              title={t('lofi.stationHint', { name: current.name })}
              onClick={() => onStation(station + 1)}
            >
              {t('lofi.next', { n: station + 1, total: STATIONS.length })}
              <Icon name="next" />
            </button>
          )}
        </span>
      </div>
      {/* The play button is the block's main control: round and large, beside what is playing. */}
      <div className="pl-main">
        <button className="pl-play" onClick={onToggle} disabled={status !== 'ready'} aria-label={playing ? t('lofi.pauseLabel') : t('lofi.play')}>
          <Icon name={playing ? 'pause' : 'play'} />
        </button>
        <div className="pl-title">
          {current.title.split('\n').map((line, i) => (
            <span key={line}>
              {i > 0 && <br />}
              {line}
            </span>
          ))}
        </div>
      </div>
      <div
        className="pl-vol"
        role="slider"
        tabIndex={0}
        aria-label={t('lofi.volume')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        onKeyDown={(e) => {
          const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? STEP : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -STEP : 0
          if (!d) return
          e.preventDefault()
          onVolume(round(volume + d))
        }}
        onWheel={(e) => onVolume(round(volume + (e.deltaY < 0 ? STEP : -STEP)))}
      >
        <Icon name={pct === 0 ? 'muted' : 'sound'} />
        <div
          className="pl-track"
          style={{ ['--v' as string]: `${pct}%` }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            fromPointer(e)
          }}
          onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && fromPointer(e)}
        >
          <i />
        </div>
        <span className="pl-pct">{t('lofi.vol', { n: pad2(pct) })}</span>
      </div>
    </div>
  )
}
