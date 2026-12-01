import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { useI18n, type Key } from '@/i18n'
import Icon, { type IconName } from '@/shared/ui/Icon'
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

const USE_ICON: Record<Use, IconName> = {
  timer: 'timer',
  tasks: 'list',
  radio: 'wave',
  sounds: 'sound',
  podcast: 'play',
  visuals: 'breathe',
}

// The send shortcut, named the way the keyboard in front of the person names it.
const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl'

type Step = 'form' | 'sending' | 'done' | 'error'

/** The ideas form in a dialog (a bottom sheet on phones), posted to /api/feedback, then a thank-you. */
export default function SurveyDialog({ onClose, onSent, style }: { onClose: () => void; onSent?: () => void; style?: CSSProperties }) {
  const { t, lang } = useI18n()
  const titleId = useId()
  const [step, setStep] = useState<Step>('form')
  const [idea, setIdea] = useState('')
  const [uses, setUses] = useState<Use[]>([])
  const [website, setWebsite] = useState('')

  const layer = useRef<HTMLDivElement>(null)

  // Escape closes the dialog, unless it would throw away something typed. Either way it is the dialog's alone.
  // Tab stays inside the dialog, which is modal: the page behind it can't be reached.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Caught on the way down (capture) and stopped: no other Escape listener (popovers, drag, breathing) acts.
        e.preventDefault()
        e.stopPropagation()
        if (step === 'done' || !idea.trim()) onClose()
      } else if (e.key === 'Tab' && layer.current) {
        const items = Array.from(layer.current.querySelectorAll<HTMLElement>('button:not([disabled]), textarea, [href]'))
        const [firstItem, lastItem] = [items[0], items.at(-1)]
        if (!firstItem || !lastItem) return
        const inside = layer.current.contains(document.activeElement)
        if (e.shiftKey && (document.activeElement === firstItem || !inside)) {
          e.preventDefault()
          lastItem.focus()
        } else if (!e.shiftKey && (document.activeElement === lastItem || !inside)) {
          e.preventDefault()
          firstItem.focus()
        }
      }
    }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [step, idea, onClose])

  const toggle = (u: Use) => setUses((cur) => (cur.includes(u) ? cur.filter((x) => x !== u) : [...cur, u]))

  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    if (!idea.trim() || step === 'sending') return
    setStep('sending')
    const ok = await sendFeedback({ idea: idea.trim(), uses, lang, website })
    setStep(ok ? 'done' : 'error')
    if (ok) onSent?.()
  }

  const left = IDEA_MAX - idea.length
  const ready = idea.trim() !== '' && step !== 'sending'
  return (
    // data-block-shortcuts: while it is open, the app's single-key shortcuts (useShortcuts) stay off.
    <div className="sv-layer" ref={layer} style={style} data-block-shortcuts>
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
              <p className="sv-eyebrow">
                <span className="sv-spark" aria-hidden="true" />
                {t('notice.surveyEyebrow')}
              </p>
              <p className="sv-title" id={titleId}>
                {t('notice.surveyTitle')}
              </p>
              <p className="sv-lead">{t('notice.surveyLead')}</p>
            </div>
            <button type="button" className="sv-close" aria-label={t('notice.close')} onClick={onClose}>
              <Icon name="close" />
            </button>
          </header>

          <fieldset className="sv-field">
            <legend className="sv-label">
              <span className="sv-num">01</span>
              {t('notice.usesLabel')}
              <span className="sv-optional">{t('notice.optional')}</span>
            </legend>
            <div className="sv-uses">
              {USES.map((u) => (
                <button key={u} type="button" className="sv-use" aria-pressed={uses.includes(u)} onClick={() => toggle(u)}>
                  <Icon name={USE_ICON[u]} />
                  <span>{t(USE_LABEL[u])}</span>
                  <span className="sv-use-tick" aria-hidden="true">
                    <Icon name="check" />
                  </span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="sv-field">
            <label className="sv-label" htmlFor={`${titleId}-idea`}>
              <span className="sv-num">02</span>
              {t('notice.ideaLabel')}
            </label>
            <div className="sv-idea-box">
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
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault()
                    void submit()
                  }
                }}
              />
              <div className="sv-idea-foot" aria-hidden="true">
                <span className="sv-hint">{t('notice.sendHint', { mod: MOD })}</span>
                <span className="sv-count" data-low={left < 200 || undefined}>
                  {idea.length}/{IDEA_MAX}
                </span>
              </div>
            </div>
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
            <p className="sv-privacy">
              <span className="sv-privacy-dot" aria-hidden="true" />
              {t('notice.privacy')}
            </p>
            <button type="submit" className="sv-btn sv-send" disabled={!ready}>
              {step === 'sending' ? t('notice.sending') : t('notice.send')}
              {step !== 'sending' && <Icon name="right" />}
            </button>
          </footer>
        </form>
      )}
    </div>
  )
}
