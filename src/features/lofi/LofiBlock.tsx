import type { PointerEvent } from 'react'
import { useT } from '@/i18n'
import Icon from '@/shared/ui/Icon'
import { GROUP_SIZE, isXmasSeason, STATIONS, stationGroup, stepStation, toggleXmas, type LofiStatus } from './useYouTubeLofi'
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
  /** The Santa hat: part of the Christmas decorations, whatever station is playing. */
  hat?: boolean
}

const STEP = 0.05
const round = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 100) / 100

export default function LofiBlock({ status, playing, volume, onToggle, onVolume, station = 0, onStation, hat = false }: Props) {
  const t = useT()
  const pct = Math.round(volume * 100)
  const unavailable = status === 'unavailable'
  const current = STATIONS[station] ?? STATIONS[0]
  const group = stationGroup(STATIONS[station] ? station : 0)

  // Pointer position on the bar -> volume. Pointer capture keeps a drag going past either end of the bar.
  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    onVolume(round((e.clientX - r.left) / (r.width || 1)))
  }

  return (
    <div className={`pl${unavailable ? ' off' : ''}`}>
      <div className="pl-row">
        <span className="pl-label">{t('lofi.radio')}</span>
        {/* The status stays beside the label; only the buttons drop to a line of their own when the column is narrow. */}
        <span className="pl-status">
          {unavailable ? t('lofi.unavailable') : status === 'loading' ? t('lofi.loading') : playing ? t('lofi.playing') : t('lofi.paused')}
        </span>
        <span className="pl-ctrl">
          {/* Both groups in sight, each with its size: a single "Carols" toggle hid that the regular radio has more stations.
              The group already playing is a no-op (picking a station again would reload its stream).
              Out of season it stays while a Christmas station plays (the app was left open past 6 January), as the way back. */}
          {onStation && !unavailable && (isXmasSeason() || current.xmas) && (
            <span className="pl-groups" role="group" aria-label={t('lofi.groups')}>
              <button
                aria-pressed={!current.xmas}
                aria-label={t('lofi.groupLabel', { name: t('lofi.regular'), n: GROUP_SIZE.regular })}
                onClick={() => current.xmas && onStation(toggleXmas(station))}
              >
                {t('lofi.regular')}
                <span className="pl-count">{GROUP_SIZE.regular}</span>
              </button>
              <button
                aria-pressed={!!current.xmas}
                aria-label={t('lofi.groupLabel', { name: t('lofi.xmas'), n: GROUP_SIZE.xmas })}
                title={t('lofi.xmasHint')}
                onClick={() => !current.xmas && onStation(toggleXmas(station))}
              >
                {t('lofi.xmas')}
                <span className="pl-count">{GROUP_SIZE.xmas}</span>
              </button>
            </span>
          )}
          {/* One pill, two halves: back on the left, the count and forward on the right. */}
          {onStation && !unavailable && (
            <span className="pl-step">
              <button aria-label={t('lofi.prev')} title={t('lofi.prev')} onClick={() => onStation(stepStation(station, -1))}>
                <Icon name="prev" />
              </button>
              <button
                aria-label={t('lofi.station', { name: current.name })}
                title={t('lofi.stationHint', { name: current.name })}
                onClick={() => onStation(stepStation(station, 1))}
              >
                {t('lofi.next', { n: group.pos + 1, total: group.count })}
                <Icon name="next" />
              </button>
            </span>
          )}
        </span>
      </div>
      {/* The play button is the block's main control: round and large, beside what is playing. */}
      <div className="pl-main">
        {hat && (
          <svg className="pl-hat" viewBox="0 0 80 56" aria-hidden="true">
            {/* classic Santa hat: red cap, white fur trim and pompom, with a soft outline so the white reads on any theme */}
            <path d="M12 42C14 20 30 6 50 6c12 0 20 8 22 21l2 15z" fill="#d7263d" />
            <rect x="4" y="38" width="72" height="14" rx="7" fill="#fff" stroke="rgba(0,0,0,.28)" strokeWidth="1" />
            <circle cx="71" cy="27" r="7" fill="#fff" stroke="rgba(0,0,0,.28)" strokeWidth="1" />
          </svg>
        )}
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
