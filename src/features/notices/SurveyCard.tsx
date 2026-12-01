import { useState, type FormEvent } from 'react'
import { useI18n, type Key } from '@/i18n'
import { IDEA_MAX, sendFeedback, USES, type Use } from './survey'

const USE_LABEL: Record<Use, Key> = {
  timer: 'notice.useTimer',
  tasks: 'notice.useTasks',
  radio: 'notice.useRadio',
  sounds: 'notice.useSounds',
  podcast: 'notice.usePodcast',
  visuals: 'notice.useVisuals',
}

type Step = 'ask' | 'form' | 'sending' | 'done' | 'error'

/** The one-time, optional ideas survey: an invitation, then a short form posted to /api/feedback. */
export default function SurveyCard({ onClose }: { onClose: () => void }) {
  const { t, lang } = useI18n()
  const [step, setStep] = useState<Step>('ask')
  const [idea, setIdea] = useState('')
  const [uses, setUses] = useState<Use[]>([])
  const [website, setWebsite] = useState('')

  const toggle = (u: Use) => setUses((cur) => (cur.includes(u) ? cur.filter((x) => x !== u) : [...cur, u]))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!idea.trim()) return
    setStep('sending')
    setStep((await sendFeedback({ idea: idea.trim(), uses, lang, website })) ? 'done' : 'error')
  }

  if (step === 'ask') {
    return (
      <div className="notice" role="dialog" aria-label={t('notice.surveyTitle')}>
        <p className="notice-title">{t('notice.surveyTitle')}</p>
        <p className="notice-text">{t('notice.surveyText')}</p>
        <div className="notice-actions">
          <button type="button" className="btn notice-primary" onClick={() => setStep('form')}>
            {t('notice.surveyOpen')}
          </button>
          <button type="button" className="btn notice-ghost" onClick={onClose}>
            {t('notice.surveyNo')}
          </button>
        </div>
      </div>
    )
  }

  if (step === 'done') {
    return (
      <div className="notice" role="dialog" aria-label={t('notice.surveyTitle')}>
        <p className="notice-title">{t('notice.thanksTitle')}</p>
        <p className="notice-text">{t('notice.thanksText')}</p>
        <div className="notice-actions">
          <button type="button" className="btn notice-ghost" onClick={onClose}>
            {t('notice.close')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <form className="notice" aria-label={t('notice.surveyTitle')} onSubmit={submit}>
      <fieldset className="notice-uses">
        <legend className="notice-label">{t('notice.usesLabel')}</legend>
        {USES.map((u) => (
          <button
            key={u}
            type="button"
            className="notice-chip"
            aria-pressed={uses.includes(u)}
            onClick={() => toggle(u)}
          >
            {t(USE_LABEL[u])}
          </button>
        ))}
      </fieldset>
      <label className="notice-label" htmlFor="notice-idea">
        {t('notice.ideaLabel')}
      </label>
      <textarea
        id="notice-idea"
        className="notice-idea"
        rows={4}
        maxLength={IDEA_MAX}
        required
        autoFocus
        value={idea}
        placeholder={t('notice.ideaPlaceholder')}
        onChange={(e) => setIdea(e.target.value)}
      />
      {/* Honeypot: hidden from people and screen readers; bots fill every field. */}
      <input
        className="notice-hp"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
      />
      {step === 'error' && (
        <p className="notice-error" role="alert">
          {t('notice.sendError')}
        </p>
      )}
      <div className="notice-actions">
        <button type="submit" className="btn notice-primary" disabled={step === 'sending' || !idea.trim()}>
          {step === 'sending' ? t('notice.sending') : t('notice.send')}
        </button>
        <button type="button" className="btn notice-ghost" onClick={onClose}>
          {t('notice.cancel')}
        </button>
      </div>
    </form>
  )
}
