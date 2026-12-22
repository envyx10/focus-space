import type { ReactNode } from 'react'
import { LANGS, useI18n } from '@/i18n'
import type { TimerStatus } from '@/features/timer/useTimer'
import Weather from '@/features/weather/Weather'
import type { Now } from '@/features/weather/api'
import './header.css'
import { formatDay, pad2 } from '@/shared/lib/format'

type Props = { sessionNumber: number; now: Date; weather?: Now | null; status?: TimerStatus; resting?: boolean; muteSlot?: ReactNode; sleepSlot?: ReactNode; settingsSlot?: ReactNode; accountSlot: ReactNode; updateSlot?: ReactNode }

export default function Header({ sessionNumber, now, weather = null, status = 'idle', resting = false, muteSlot, sleepSlot, settingsSlot, accountSlot, updateSlot }: Props) {
  const { t, lang, setLang } = useI18n()
  return (
    <div className="hd">
      <span className="hd-brand">
        Focus/Space
        {updateSlot}
      </span>
      <span className="hd-session">
        {t('header.session', { n: pad2(sessionNumber) })} — <span className={status === 'running' ? 'acc' : 'hd-idle'}>{t(resting && status === 'running' ? 'phase.short' : `status.${status}`)}</span>
      </span>
      <span className="hd-date">
        {formatDay(now, lang)} <Weather now={weather} />
      </span>
      <span className="hd-account">
        {/* Always in sight: buried in Settings, people didn't know the app speaks English. */}
        <span className="hd-lang" role="group" aria-label={t('settings.language')}>
          {LANGS.map((l) => (
            <button key={l} lang={l} aria-pressed={lang === l} title={t(`lang.${l}`)} onClick={() => setLang(l)}>
              {l.toUpperCase()}
            </button>
          ))}
        </span>
        {muteSlot}
        {sleepSlot}
        {settingsSlot}
        {accountSlot}
      </span>
    </div>
  )
}
