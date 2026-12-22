import { useRef, useState } from 'react'
import { useT } from '@/i18n'
import { useDismiss } from '@/shared/hooks/useDismiss'
import Icon from '@/shared/ui/Icon'
import { manageAccount } from './accountDialogBus'
import { openLogin } from './loginRoute'
import { useAccountActions } from './useAccountActions'
import type { Session } from './useSession'
import './account.css'

/** The account button in the top bar: signed out it opens the sign-in page; signed in, a small menu to sign out. */
export default function AccountMenu({ session }: { session: Session }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const account = useAccountActions(session)
  useDismiss(root, open, () => setOpen(false))

  if (!session.user) {
    return (
      <div className="acct">
        {/* The bar's one call to action: filled, after the quiet utilities. Signed in, "Account" goes back to plain text. */}
        <button className="acct-btn acct-cta" onClick={openLogin}>
          {t('account.guest')}
          <Icon name="out" />
        </button>
      </div>
    )
  }

  return (
    <div className="acct" ref={root}>
      <button className="acct-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {t('account.user')}
        <Icon name="user" />
      </button>
      {open && (
        <div className="acct-panel" role="dialog" aria-label={t('account.title')}>
          <div className="num">03</div>
          <div className="lbl">{t('account.title')}</div>
          <p className="acct-row">{session.user.email}</p>
          <p className="acct-row acct-dim">{t('account.syncing')}</p>
          <button
            className="acct-row acct-act"
            onClick={() => {
              setOpen(false)
              manageAccount()
            }}
          >
            {t('account.manage')}
          </button>
          <button className="acct-row acct-act" onClick={account.signOut}>
            {t('account.signOut')}
          </button>
          {account.message && (
            <p className="acct-row acct-msg" role="status">
              {account.message}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
