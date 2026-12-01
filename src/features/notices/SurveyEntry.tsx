import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '@/i18n'
import Icon from '@/shared/ui/Icon'
import { openedFromLink } from './survey'
import SurveyDialog from './SurveyDialog'
import './survey.css'

type Props = { className?: string }

/**
 * The always-there way into the ideas survey: a card above the clock (a pill when space is short).
 * The form opens in a dialog on <body>, clear of the panel's stacking context. `?survey` opens it on load.
 */
export default function SurveyEntry({ className }: Props) {
  const { t } = useI18n()
  const [open, setOpen] = useState(openedFromLink)
  return (
    <>
      <button
        type="button"
        className={className ? `sv-entry ${className}` : 'sv-entry'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span className="sv-entry-text">
          <span className="sv-eyebrow">
            <span className="sv-spark" aria-hidden="true" />
            {t('notice.surveyEyebrow')}
          </span>
          <span className="sv-entry-title">{t('notice.entryTitle')}</span>
        </span>
        <span className="sv-entry-go">
          <span className="sv-entry-go-label">{t('notice.surveyOpen')}</span>
          <span className="sv-entry-go-short">{t('notice.entryShort')}</span>
          <Icon name="right" />
        </span>
      </button>
      {open && createPortal(<SurveyDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}
