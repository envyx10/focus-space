import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '@/i18n'
import Icon from '@/shared/ui/Icon'
import { AuthError, changePassword, hasPassword } from './api'
import { MIN_PASSWORD } from './useAccountActions'
import type { Session } from './useSession'
import '@/features/notices/survey.css'
import './account.css'

/** What someone can do with their account besides using it: take their data, change the password, close it. Same in both shells. */
export default function AccountDialog({ session, onClose, style }: { session: Session; onClose: () => void; style?: CSSProperties }) {
  const t = useT()
  const [withPassword, setWithPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [typed, setTyped] = useState('')
  const email = session.user?.email ?? ''

  useEffect(() => {
    let alive = true
    hasPassword().then(
      (yes) => alive && setWithPassword(yes),
      () => {}, // unreachable: the rest of the dialog still works, or says why not
    )
    return () => {
      alive = false
    }
  }, [])

  // Modal for real: what is behind can't be reached, and the focus goes back where it was.
  const layer = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const behind = [...document.body.children].filter((el): el is HTMLElement => el !== layer.current && el instanceof HTMLElement && !el.inert && !el.hasAttribute('data-timer-status'))
    behind.forEach((el) => (el.inert = true))
    layer.current?.querySelector<HTMLElement>('.sv-close')?.focus()
    return () => {
      behind.forEach((el) => (el.inert = false))
      if (before?.isConnected) before.focus()
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])

  const run = async (action: () => Promise<void>, done?: string) => {
    setBusy(true)
    setMessage('')
    try {
      await action()
      if (done) setMessage(done)
    } catch (e) {
      setMessage(t(e instanceof AuthError && e.code === 'INVALID_PASSWORD' ? 'account.badCurrent' : 'account.failed'))
    } finally {
      setBusy(false)
    }
  }

  const submitPassword = (e: FormEvent) => {
    e.preventDefault()
    if (next.length < MIN_PASSWORD) return setMessage(t('account.shortPassword'))
    void run(async () => {
      await changePassword(current, next)
      setCurrent('')
      setNext('')
    }, t('account.passwordSaved'))
  }

  return createPortal(
    <div ref={layer} className="sv-layer" style={style} data-block-shortcuts>
      <div className="sv-backdrop" aria-hidden="true" onClick={onClose} />
      <div className="sv-dialog acct-dialog" role="dialog" aria-modal="true" aria-labelledby="acct-dialog-title">
        <header className="sv-head">
          <div>
            <h2 className="sv-title" id="acct-dialog-title">
              {t('account.manage')}
            </h2>
            <p className="sv-lead">{email}</p>
          </div>
          <button type="button" className="sv-close" aria-label={t('account.close')} onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>

        <section>
          <h3>{t('account.data')}</h3>
          <a className="sv-btn sv-ghost" href="/api/account/export" download="focus-space.json">
            {t('account.download')}
          </a>
          <button type="button" className="sv-btn sv-ghost" disabled={busy} onClick={() => void run(session.signOutEverywhere)}>
            {t('account.signOutAll')}
          </button>
        </section>

        {withPassword && (
          <form onSubmit={submitPassword}>
            <h3>{t('account.password')}</h3>
            <label>
              {t('account.currentPassword')}
              <input type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
            </label>
            <label>
              {t('account.newPassword')}
              <input type="password" autoComplete="new-password" required minLength={MIN_PASSWORD} maxLength={128} value={next} onChange={(e) => setNext(e.target.value)} />
            </label>
            <button type="submit" className="sv-btn sv-ghost" disabled={busy}>
              {t('account.savePassword')}
            </button>
          </form>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault()
            void run(() => session.deleteAccount(typed))
          }}
        >
          <h3>{t('account.delete')}</h3>
          <p>{t('account.deleteHint')}</p>
          <label>
            {t('account.deleteConfirm')}
            <input type="email" autoComplete="off" spellCheck={false} placeholder={email} value={typed} onChange={(e) => setTyped(e.target.value)} />
          </label>
          <button type="submit" className="sv-btn acct-delete" disabled={busy || typed.trim().toLowerCase() !== email.toLowerCase()}>
            {t('account.deleteForever')}
          </button>
        </form>

        <p className="acct-said" role="status">
          {message}
        </p>
      </div>
    </div>,
    document.body,
  )
}
