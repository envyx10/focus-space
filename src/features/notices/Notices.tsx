import { useState } from 'react'
import { useI18n } from '@/i18n'
import { surveyThisLaunch } from './survey'
import SurveyCard from './SurveyCard'
import { useUpdateAvailable } from './useUpdateAvailable'
import './notices.css'

type Props = { updateAvailable?: boolean; survey?: boolean }

/** Small cards over the app: a newer version is out (reload), and the one-time, optional ideas survey (SurveyCard). */
export default function Notices(props: Props) {
  const { t } = useI18n()
  const checked = useUpdateAvailable()
  const update = props.updateAvailable ?? checked
  const [updateHidden, setUpdateHidden] = useState(false)
  const [surveyOpen, setSurveyOpen] = useState(() => props.survey ?? surveyThisLaunch())

  const showUpdate = update && !updateHidden
  if (!showUpdate && !surveyOpen) return null
  return (
    <div className="notices" role="region" aria-label={t('notice.region')}>
      {showUpdate && (
        <div className="notice" role="status">
          <p className="notice-title">{t('notice.updateTitle')}</p>
          <p className="notice-text">{t('notice.updateText')}</p>
          <div className="notice-actions">
            <button type="button" className="btn notice-primary" onClick={() => location.reload()}>
              {t('notice.updateReload')}
            </button>
            <button type="button" className="btn notice-ghost" onClick={() => setUpdateHidden(true)}>
              {t('notice.later')}
            </button>
          </div>
        </div>
      )}
      {surveyOpen && !showUpdate && <SurveyCard onClose={() => setSurveyOpen(false)} />}
    </div>
  )
}
