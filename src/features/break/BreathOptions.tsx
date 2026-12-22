import { useI18n } from '@/i18n'
import { PATTERNS, TECHNIQUES, type Technique } from './breath'
import { BREATH_MINUTES, type BreathPrefs } from './setup'

type Props = {
  prefs: BreathPrefs
  onChange: (patch: Partial<BreathPrefs>) => void
  /** In a break "no end" means until the break is over. */
  inBreak: boolean
  /** The device can vibrate: the switch only shows where it does something. */
  canVibrate: boolean
  /** Inside the phone shell: its own switches. */
  phone: boolean
}

/** Technique, length and the guides for closed eyes. The same content in the desktop panel and the phone's sheet. */
export default function BreathOptions({ prefs, onChange, inBreak, canVibrate, phone }: Props) {
  const { t, lang } = useI18n()
  const rhythm = (id: Technique) => PATTERNS[id].map((s) => (s.ms / 1000).toLocaleString(lang)).join(' · ')
  const toggle = (key: 'sound' | 'vibrate', hint?: string) => (
    <label className="br-set-toggle">
      <span>
        {t(`breath.${key}`)}
        {hint && <small>{hint}</small>}
      </span>
      <input className={phone ? 'm-switch' : 'set-switch'} type="checkbox" role="switch" checked={prefs[key]} onChange={(e) => onChange({ [key]: e.target.checked })} />
    </label>
  )
  return (
    <>
      <div className="br-techs" role="group" aria-label={t('breath.technique')}>
        {TECHNIQUES.map((id) => (
          <button key={id} className="br-tech" aria-pressed={prefs.technique === id} onClick={() => onChange({ technique: id })}>
            <span className="br-tech-name">{t(`breath.${id}`)}</span>{' '}
            <span className="br-tech-rhythm">{rhythm(id)}</span>{' '}
            <span className="br-tech-for">{t(`breath.${id}.for`)}</span>
          </button>
        ))}
      </div>
      <div className="br-lens" role="group" aria-label={t('breath.length')}>
        {BREATH_MINUTES.map((n) => (
          <button key={n} aria-pressed={prefs.minutes === n} onClick={() => onChange({ minutes: n })}>
            {n ? t('guided.min', { n }) : t(inBreak ? 'breath.wholeBreak' : 'breath.free')}
          </button>
        ))}
      </div>
      {toggle('sound', t('breath.soundHint'))}
      {canVibrate && toggle('vibrate')}
    </>
  )
}
