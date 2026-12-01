import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '@/i18n'
import Icon from '@/shared/ui/Icon'
import { openedFromLink, readStage, writeStage, type EntryStage } from './survey'
import SurveyDialog from './SurveyDialog'
import './survey.css'

type Props = {
  className?: string
  /** A focus session is running: step out of the way (it fades, keeping its space so the clock doesn't move). */
  away?: boolean
}

/**
 * The way into the ideas survey, above the clock. Quiet by design: only in pauses (`away` hides it), a card
 * until it has been closed or used, then a small pill for good. The form opens in a dialog on <body>, clear
 * of the panel's stacking context. `?survey` opens it on load.
 */
export default function SurveyEntry({ className, away = false }: Props) {
  const { t } = useI18n()
  const [open, setOpen] = useState(openedFromLink)
  const [stage, setStage] = useState<EntryStage>(readStage)
  const settle = (next: EntryStage) => {
    setStage(next)
    writeStage(next)
  }

  const cls = ['sv-entry', stage === 'card' ? '' : 'sv-entry-pill', className ?? ''].filter(Boolean).join(' ')
  const hidden = away && !open
  return (
    <>
      {stage === 'card' ? (
        <div className={cls} data-away={hidden || undefined} inert={hidden}>
          <span className="sv-entry-text">
            <span className="sv-eyebrow">
              <span className="sv-spark" aria-hidden="true" />
              {t('notice.surveyEyebrow')}
            </span>
            <span className="sv-entry-title">{t('notice.entryTitle')}</span>
          </span>
          <button type="button" className="sv-entry-go" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <span className="sv-entry-go-label">{t('notice.surveyOpen')}</span>
            <span className="sv-entry-go-short">{t('notice.entryShort')}</span>
            <Icon name="right" />
          </button>
          <button type="button" className="sv-entry-x" aria-label={t('notice.entryHide')} title={t('notice.entryHide')} onClick={() => settle('pill')}>
            <Icon name="close" />
          </button>
        </div>
      ) : (
        <button type="button" className={cls} data-away={hidden || undefined} inert={hidden} aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <span className="sv-entry-go">
            {stage === 'sent' ? <Icon name="check" /> : <span className="sv-spark" aria-hidden="true" />}
            {stage === 'sent' ? t('notice.entryAgain') : t('notice.entryShort')}
            <Icon name="right" />
          </span>
        </button>
      )}
      {open &&
        createPortal(
          <SurveyDialog
            onClose={() => setOpen(false)}
            onSent={() => settle('sent')}
          />,
          document.body,
        )}
    </>
  )
}
