import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '@/i18n'
import { MAX_SCENES } from '@/features/prefs/prefs'
import Icon from '@/shared/ui/Icon'
import { dismissMix, playing, receivedMix, type Mix } from './mixLink'
import '@/features/notices/survey.css'
import './shared-mix.css'

type Props = {
  onApply: (mix: Mix) => void
  /** Keeps it with the saved mixes; false when there is no room left. */
  onSave: (name: string, mix: Mix) => boolean
  style?: CSSProperties
}

/**
 * Offers the mix of a shared link: apply it, save it or close. Nothing changes until one is pressed, and that press is
 * also the gesture the browser asks for before it lets sound start. Not modal: the app behind it can be used.
 */
export default function SharedMixNotice({ onApply, onSave, style }: Props) {
  const t = useT()
  const [mix, setMix] = useState(receivedMix)
  const [applied, setApplied] = useState(false)
  const [saved, setSaved] = useState<'yes' | 'full' | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const kept = saved === 'yes'
  // The card takes the focus, not Apply: Space must go on starting the timer, not swap the mix. And again when the
  // pressed button goes away, so Escape and Tab still work from here.
  useEffect(() => card.current?.focus({ preventScroll: true }), [applied, kept])
  if (!mix) return null

  const close = () => {
    dismissMix()
    setMix(null)
  }
  const apply = () => {
    onApply(mix)
    if (kept) close()
    else {
      setApplied(true)
      setSaved(null)
    }
  }
  const save = () => {
    if (!onSave(mix.name || t('mix.unnamed'), mix)) setSaved('full')
    else if (applied) close()
    else setSaved('yes')
  }
  const sounds = playing(mix)
    .map((id) => t(`channel.${id}`))
    .join(' · ')

  return createPortal(
    <div
      ref={card}
      className="smx"
      tabIndex={-1}
      role="dialog"
      aria-labelledby="smx-title"
      aria-describedby="smx-sounds"
      style={style}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        close()
      }}
    >
      <div className="smx-text">
        <p className="sv-eyebrow" id="smx-title">
          <span className="sv-spark" aria-hidden="true" />
          {t('mix.received')}
        </p>
        {mix.name && <p className="smx-name">{mix.name}</p>}
        <p className="smx-sounds" id="smx-sounds">
          {sounds}
        </p>
      </div>
      <div className="smx-acts">
        {!applied && (
          <button type="button" className="sv-btn sv-send" onClick={apply}>
            {t('mix.apply')}
          </button>
        )}
        {!kept && (
          <button type="button" className="sv-btn sv-ghost" onClick={save}>
            {t('mix.save')}
          </button>
        )}
      </div>
      <button type="button" className="sv-close" aria-label={t('notice.close')} title={t('notice.close')} onClick={close}>
        <Icon name="close" />
      </button>
      <p className="smx-status" role="status">
        {saved === 'full' ? t('mix.full', { n: MAX_SCENES }) : kept ? t('mix.saved') : applied ? t('mix.applied') : ''}
      </p>
    </div>,
    document.body,
  )
}
