import { useState } from 'react'
import { useI18n } from '@/i18n'
import { surveyThisLaunch } from './survey'
import SurveyCard from './SurveyCard'
import './notices.css'

type Props = { survey?: boolean }

/** The card over the app for the one-time, optional ideas survey (the update notice is UpdateBadge). */
export default function Notices(props: Props) {
  const { t } = useI18n()
  const [surveyOpen, setSurveyOpen] = useState(() => props.survey ?? surveyThisLaunch())
  if (!surveyOpen) return null
  return (
    <div className="notices" role="region" aria-label={t('notice.region')}>
      <SurveyCard onClose={() => setSurveyOpen(false)} />
    </div>
  )
}
