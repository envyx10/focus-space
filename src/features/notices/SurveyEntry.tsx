import { useEffect, useState } from 'react'
import { useI18n } from '@/i18n'
import Icon from '@/shared/ui/Icon'
import { dismissEntry, isFirstVisit, onSurvey, openSurvey } from './survey'
import './survey.css'

type Props = {
  className?: string
  /** A focus session is running: step out of the way (it fades, keeping its space so the clock doesn't move). */
  away?: boolean
  /** Whether to invite on this visit; read from storage unless given (tests). */
  first?: boolean
}

/**
 * The one-time invitation to the ideas survey, above the clock: shown once (see takeInvite: after the update for
 * people who used the app before, after a day for someone new), and gone for that visit too once closed or answered. Later on, the way in is Settings. The form itself is SurveyHost's.
 */
export default function SurveyEntry({ className, away = false, first }: Props) {
  const { t } = useI18n()
  const [shown, setShown] = useState(() => first ?? isFirstVisit())
  useEffect(() => onSurvey('sent', () => setShown(false)), [])
  if (!shown) return null

  return (
    <div className={className ? `sv-entry ${className}` : 'sv-entry'} data-away={away || undefined} inert={away}>
      <span className="sv-entry-text">
        <span className="sv-eyebrow">
          <span className="sv-spark" aria-hidden="true" />
          {t('notice.surveyEyebrow')}
        </span>
        <span className="sv-entry-title">{t('notice.entryTitle')}</span>
      </span>
      <button type="button" className="sv-entry-go" aria-haspopup="dialog" onClick={openSurvey}>
        <span className="sv-entry-go-label">{t('notice.surveyOpen')}</span>
        <span className="sv-entry-go-short">{t('notice.entryShort')}</span>
        <Icon name="right" />
      </button>
      <button type="button" className="sv-entry-x" aria-label={t('notice.entryHide')} title={t('notice.entryHide')} onClick={() => {
          dismissEntry()
          setShown(false)
        }}
      >
        <Icon name="close" />
      </button>
    </div>
  )
}
