import { useId } from 'react'
import { useT } from '@/i18n'
import { SLEEP_MINUTES, sleepText } from './sleep'
import type { SleepTimer } from './useSleepTimer'

/** The sleep timer's choices and what it is doing: the same content in the desktop menu and the phone's Sound tab. */
export default function SleepOptions({ sleep, segClass, noteClass, onPick }: { sleep: SleepTimer; segClass: string; noteClass: string; onPick?: () => void }) {
  const t = useT()
  const noteId = useId()
  const pick = (fn: () => void) => () => {
    onPick?.()
    fn()
  }
  return (
    <>
      <div className={segClass} role="group" aria-label={t('sleep.title')} aria-describedby={noteId}>
        <button aria-pressed={sleep.minutes === null} onClick={pick(sleep.cancel)}>
          {t('sleep.off')}
        </button>
        {SLEEP_MINUTES.map((n) => (
          <button key={n} aria-pressed={sleep.minutes === n} aria-label={t('sleep.option', { n })} onClick={pick(() => sleep.start(n))}>
            {n}
          </button>
        ))}
      </div>
      <p id={noteId} className={noteClass}>
        {sleep.remainingMs === null ? t('sleep.note') : sleepText(t, sleep.remainingMs)}
      </p>
    </>
  )
}
