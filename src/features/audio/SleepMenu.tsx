import { useRef, useState } from 'react'
import { useT } from '@/i18n'
import { useDismiss } from '@/shared/hooks/useDismiss'
import Icon from '@/shared/ui/Icon'
import { sleepMinutesLeft, sleepText } from './sleep'
import SleepOptions from './SleepOptions'
import type { SleepTimer } from './useSleepTimer'
import './sleep.css'

/** The sleep timer in the desktop header, beside the sound button: a moon, plus the minutes left while it runs. */
export default function SleepMenu({ sleep }: { sleep: SleepTimer }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  useDismiss(root, open, () => {
    // Closing removes the focused choice: the keyboard goes back to the button instead of the page.
    if (root.current?.contains(document.activeElement)) button.current?.focus()
    setOpen(false)
  })
  const left = sleep.remainingMs
  return (
    <div className="slp" ref={root}>
      <button
        ref={button}
        className="slp-btn"
        data-on={left !== null || undefined}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={left === null ? t('sleep.title') : `${t('sleep.title')}: ${sleepText(t, left)}`}
        title={left === null ? t('sleep.title') : sleepText(t, left)}
        onClick={() => setOpen((o) => !o)}
      >
        {left !== null && <span>{t('sleep.short', { n: sleepMinutesLeft(left) })}</span>}
        <Icon name="moon" />
      </button>
      {open && (
        <div className="slp-panel" role="dialog" aria-label={t('sleep.title')}>
          <div className="lbl">{t('sleep.title')}</div>
          <SleepOptions sleep={sleep} segClass="slp-seg" noteClass="slp-note" />
        </div>
      )}
    </div>
  )
}
