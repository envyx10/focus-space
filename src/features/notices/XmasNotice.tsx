import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { cameWithMix } from '@/features/audio/mixLink'
import { useT } from '@/i18n'
import { readJSON, writeJSON } from '@/shared/lib/storage'
import Icon from '@/shared/ui/Icon'
import ChristmasTree from '@/features/visual/ChristmasTree'
import { HAS_XMAS_RADIO, isChristmasSeason, seasonYear } from '@/features/visual/season'
import { cameForSurvey } from './survey'
import './xmas-notice.css'

const KEY = 'focus-space:xmas-notice'

/**
 * Whether this season's greeting was not shown yet in this browser. Someone who came through the ?survey link or a shared
 * mix gets that alone: the greeting waits for their next visit instead of opening on top of it.
 */
const pending = () => isChristmasSeason() && readJSON(KEY) !== seasonYear() && !cameForSurvey() && !cameWithMix()

type Props = {
  /** The Christmas decorations setting: switched right here, so nobody has to go and look for it. */
  xmas: boolean
  onXmas: (on: boolean) => void
  /** Calm mode hides the decorations whatever the switch says: the greeting has to say so. */
  calm?: boolean
  /** The phone shell only has the snow. */
  phone?: boolean
  style?: CSSProperties
}

/**
 * A one-time Christmas greeting each season: the decorations, with their own switch, and the Christmas radio. It lives
 * in document.body, so it gets the shell's theme variables as `style`.
 */
export default function XmasNotice({ xmas, onXmas, calm = false, phone = false, style }: Props) {
  const t = useT()
  const [open, setOpen] = useState(pending)
  const [year] = useState(seasonYear)
  const dialog = useRef<HTMLDivElement>(null)

  const close = () => {
    writeJSON(KEY, seasonYear())
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        close()
      } else if (e.key === 'Tab') {
        // the dialog is modal: Tab goes round its own controls
        e.preventDefault()
        const all = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button, input') ?? [])
        const at = all.indexOf(document.activeElement as HTMLElement)
        all.at(e.shiftKey ? (at < 0 ? -1 : at - 1) : (at + 1) % all.length)?.focus()
      }
    }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [open])

  if (!open) return null
  return createPortal(
    <div className="xn-layer" style={style} data-block-shortcuts>
      <div className="xn-backdrop" aria-hidden="true" onClick={close} />
      <div ref={dialog} className="xn" role="dialog" aria-modal="true" aria-labelledby="xn-title">
        <header className="xn-head">
          <p className="xn-kicker">{t('notice.xmasEyebrow', { year })}</p>
          <button type="button" className="xn-close" aria-label={t('notice.close')} title={t('notice.close')} onClick={close}>
            <Icon name="close" />
          </button>
        </header>

        {/* The same winter scene as the task column, standing on the dialog's own line. */}
        <div className="xn-scene" data-off={!xmas || calm || undefined}>
          <div>
            <h2 className="xn-title" id="xn-title">
              {t('notice.xmasTitle')}
            </h2>
            <p className="xn-lead">{t('notice.xmasLead')}</p>
          </div>
          <ChristmasTree />
        </div>

        <label className="xn-row">
          <span className="xn-num" aria-hidden="true">
            01
          </span>
          <span className="xn-text">
            <span className="xn-h">{t('settings.xmas')}</span>
            <span className="xn-p" id="xn-deco">
              {t(phone ? 'notice.xmasDecoSnow' : HAS_XMAS_RADIO ? 'notice.xmasDecoHat' : 'notice.xmasDecoText')} {t(calm ? 'notice.xmasDecoCalm' : 'notice.xmasDecoOff')}
            </span>
          </span>
          <input
            className="set-switch"
            type="checkbox"
            role="switch"
            aria-label={t('settings.xmas')}
            aria-describedby="xn-deco"
            checked={xmas}
            onChange={(e) => onXmas(e.target.checked)}
          />
        </label>

        {HAS_XMAS_RADIO && (
          <section className="xn-row">
            <span className="xn-num" aria-hidden="true">
              02
            </span>
            <div className="xn-text">
              <h3 className="xn-h">{t('notice.xmasRadioTitle')}</h3>
              <p className="xn-p">{t('notice.xmasRadioText')}</p>
            </div>
          </section>
        )}

        <button type="button" className="xn-ok" autoFocus onClick={close}>
          {t('notice.xmasOk')}
        </button>
      </div>
    </div>,
    document.body,
  )
}
