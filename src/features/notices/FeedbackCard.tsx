import { useEffect, useState } from 'react'
import { useI18n } from '@/i18n'
import Icon from '@/shared/ui/Icon'
import { hasSent, onSurvey, openSurvey } from './survey'
import './survey.css'

type Props = {
  className?: string
  /** Runs before the form opens: the desktop panel closes itself first. */
  onOpen?: () => void
}

/**
 * The way into the ideas survey from Settings, in both shells: a small card rather than one more row, so it
 * reads as an invitation. Once an idea is sent it thanks instead, and still lets people send another.
 */
export default function FeedbackCard({ className, onOpen }: Props) {
  const { t } = useI18n()
  const [sent, setSent] = useState(hasSent)
  useEffect(() => onSurvey('sent', () => setSent(true)), [])

  return (
    <div className={className ? `sv-card ${className}` : 'sv-card'} data-sent={sent || undefined}>
      <span className="sv-eyebrow">
        {sent ? <Icon name="check" /> : <span className="sv-spark" aria-hidden="true" />}
        {t(sent ? 'notice.sentEyebrow' : 'notice.surveyEyebrow')}
      </span>
      <p className="sv-card-title">{t(sent ? 'notice.sentTitle' : 'notice.entryTitle')}</p>
      <p className="sv-card-text">{t(sent ? 'notice.sentNote' : 'notice.sendIdeasNote')}</p>
      <button
        type="button"
        className="sv-card-go"
        aria-haspopup="dialog"
        onClick={() => {
          onOpen?.()
          openSurvey()
        }}
      >
        {t(sent ? 'notice.sendAnother' : 'notice.sendIdeas')}
        <Icon name="right" />
      </button>
    </div>
  )
}
