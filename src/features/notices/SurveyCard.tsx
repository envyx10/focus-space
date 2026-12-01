import { useEffect, useId, useState, type FormEvent } from 'react'
import { useI18n, type Key } from '@/i18n'
import Icon from '@/shared/ui/Icon'
import { IDEA_MAX, sendFeedback, USES, type Use } from './survey'
import './survey.css'

const USE_LABEL: Record<Use, Key> = {
  timer: 'notice.useTimer',
  tasks: 'notice.useTasks',
  radio: 'notice.useRadio',
  sounds: 'notice.useSounds',
  podcast: 'notice.usePodcast',
  visuals: 'notice.useVisuals',
}

type Step = 'ask' | 'form' | 'sending' | 'done' | 'error'

/**
 * The one-time, optional ideas survey. First a small invitation in a corner; if accepted, a dialog
 * (a bottom sheet on phones) with the form, posted to /api/feedback, then a thank-you.
 */
export default function SurveyCard({ onClose }: { onClose: () => void }) {
  const { t, lang } = useI18n()
  const titleId = useId()
  const [step, setStep] = useState<Step>('ask')
  const [idea, setIdea] = useState('')
  const [uses, setUses] = useState<Use[]>([])
  const [website, setWebsite] = useState('')

  const open = step !== 'ask'
  // Escape closes the dialog, unless it would throw away something typed.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (step === 'done' || !idea.trim())) onClose()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [open, step, idea, onClose])

  const toggle = (u: Use) => setUses((cur) => (cur.includes(u) ? cur.filter((x) => x !== u) : [...cur, u]))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!idea.trim() || step === 'sending') return
    setStep('sending')
    setStep((await sendFeedback({ idea: idea.trim(), uses, lang, website })) ? 'done' : 'error')
  }

  if (!open) {
    return (
      <div className="sv-invite" role="dialog" aria-labelledby={titleId}>
        <p className="sv-eyebrow">
          <span className="sv-spark" aria-hidden="true" />
          {t('notice.surveyEyebrow')}
        </p>
        <p className="sv-invite-title" id={titleId}>
          {t('notice.surveyTitle')}
        </p>
        <p className="sv-invite-text">{t('notice.surveyText')}</p>
        <div className="sv-actions">
          <button type="button" className="sv-btn sv-primary" onClick={() => setStep('form')}>
            {t('notice.surveyOpen')}
            <Icon name="right" />
          </button>
          <button type="button" className="sv-btn sv-ghost" onClick={onClose}>
            {t('notice.surveyNo')}
          </button>
        </div>
      </div>
    )
  }

  const left = IDEA_MAX - idea.length
  return (
    <div className="sv-layer">
      <div className="sv-backdrop" aria-hidden="true" onClick={() => (step === 'done' || !idea.trim()) && onClose()} />
      {step === 'done' ? (
        <div className="sv-dialog sv-done" role="dialog" aria-modal="true" aria-labelledby={titleId}>
          <span className="sv-check" aria-hidden="true">
            <Icon name="check" />
          </span>
          <p className="sv-title" id={titleId}>
            {t('notice.thanksTitle')}
          </p>
          <p className="sv-sub">{t('notice.thanksText')}</p>
          <button type="button" className="sv-btn sv-ghost" autoFocus onClick={onClose}>
            {t('notice.close')}
          </button>
        </div>
      ) : (
        <form className="sv-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} onSubmit={submit}>
          <header className="sv-head">
            <div>
              <p className="sv-eyebrow">{t('notice.surveyEyebrow')}</p>
              <p className="sv-title" id={titleId}>
                {t('notice.surveyTitle')}
              </p>
            </div>
            <button type="button" className="sv-close" aria-label={t('notice.close')} onClick={onClose}>
              <Icon name="close" />
            </button>
          </header>

          <fieldset className="sv-field">
            <legend className="sv-label">
              {t('notice.usesLabel')} <span className="sv-optional">{t('notice.optional')}</span>
            </legend>
            <div className="sv-chips">
              {USES.map((u) => (
                <button key={u} type="button" className="sv-chip" aria-pressed={uses.includes(u)} onClick={() => toggle(u)}>
                  <span className="sv-chip-box" aria-hidden="true">
                    <Icon name="check" />
                  </span>
                  {t(USE_LABEL[u])}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="sv-field">
            <label className="sv-label" htmlFor={`${titleId}-idea`}>
              {t('notice.ideaLabel')}
            </label>
            <textarea
              id={`${titleId}-idea`}
              className="sv-idea"
              rows={5}
              maxLength={IDEA_MAX}
              required
              autoFocus
              value={idea}
              placeholder={t('notice.ideaPlaceholder')}
              onChange={(e) => setIdea(e.target.value)}
            />
            <span className="sv-count" data-low={left < 200 || undefined} aria-hidden="true">
              {idea.length}/{IDEA_MAX}
            </span>
          </div>

          {/* Honeypot: hidden from people and screen readers; bots fill every field. */}
          <input
            className="sv-hp"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            name="website"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />

          {step === 'error' && (
            <p className="sv-error" role="alert">
              {t('notice.sendError')}
            </p>
          )}

          <footer className="sv-foot">
            <p className="sv-privacy">{t('notice.privacy')}</p>
            <button type="submit" className="sv-btn sv-primary" disabled={step === 'sending' || !idea.trim()}>
              {step === 'sending' ? t('notice.sending') : t('notice.send')}
            </button>
          </footer>
        </form>
      )}
    </div>
  )
}
