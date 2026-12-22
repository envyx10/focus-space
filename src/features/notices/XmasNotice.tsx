import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { cameWithMix } from '@/features/audio/mixLink'
import { useT } from '@/i18n'
import { readJSON, writeJSON } from '@/shared/lib/storage'
import Icon from '@/shared/ui/Icon'
import { HAS_XMAS_RADIO, isChristmasSeason, seasonYear } from '@/features/visual/season'
import { cameForSurvey } from './survey'
import './survey.css'
import './xmas-notice.css'

const KEY = 'focus-space:xmas-notice'

/**
 * Whether this season's greeting was not shown yet in this browser. Someone who came through the ?survey link or a shared
 * mix gets that alone: the greeting waits for their next visit instead of opening on top of it.
 */
const pending = () => isChristmasSeason() && readJSON(KEY) !== seasonYear() && !cameForSurvey() && !cameWithMix()

/**
 * A one-time Christmas greeting each season: what the Christmas mode is, how the music mode works and where to
 * turn the decorations off. It lives in document.body, so it gets the shell's theme variables as `style`.
 */
export default function XmasNotice({ style }: { style?: CSSProperties }) {
  const t = useT()
  const [open, setOpen] = useState(pending)
  const [year] = useState(seasonYear)
  const ok = useRef<HTMLButtonElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const close = () => {
      writeJSON(KEY, seasonYear())
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        close()
      } else if (e.key === 'Tab') {
        // the dialog is modal: Tab cycles between its two buttons
        e.preventDefault()
        const next = document.activeElement === ok.current ? closeBtn : ok
        next.current?.focus()
      }
    }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [open])

  const close = () => {
    writeJSON(KEY, seasonYear())
    setOpen(false)
  }

  if (!open) return null
  return createPortal(
    <div className="sv-layer" style={style} data-block-shortcuts>
      <div className="sv-backdrop" aria-hidden="true" onClick={close} />
      <div className="sv-dialog xn-dialog" role="dialog" aria-modal="true" aria-labelledby="xn-title">
        <header className="sv-head">
          <div>
            <p className="sv-eyebrow">
              <span className="sv-spark" aria-hidden="true" />
              {t('notice.xmasEyebrow', { year })}
            </p>
            <p className="sv-title" id="xn-title">
              {t('notice.xmasTitle')}
            </p>
            <p className="sv-lead">{t('notice.xmasLead')}</p>
          </div>
          <button ref={closeBtn} type="button" className="sv-close" aria-label={t('notice.close')} onClick={close}>
            <Icon name="close" />
          </button>
        </header>

        <section className="xn-item">
          <h2 className="xn-h">{t('notice.xmasDecoTitle')}</h2>
          <p className="xn-p">
            {t('notice.xmasDecoText')}
            {HAS_XMAS_RADIO && ` ${t('notice.xmasDecoHat')}`}
          </p>
          <p className="xn-where">{t('notice.xmasDecoOff')}</p>
        </section>

        {HAS_XMAS_RADIO && (
          <section className="xn-item">
            <h2 className="xn-h">{t('notice.xmasRadioTitle')}</h2>
            <p className="xn-p">{t('notice.xmasRadioText')}</p>
            <p className="xn-p">{t('notice.xmasRadioHow')}</p>
          </section>
        )}

        <footer className="sv-foot xn-foot">
          <button ref={ok} type="button" className="sv-btn sv-send" autoFocus onClick={close}>
            {t('notice.xmasOk')}
            <Icon name="right" />
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
