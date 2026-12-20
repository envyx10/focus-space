import { useRef, useState } from 'react'
import { useT } from '@/i18n'
import { useDismiss } from '@/shared/hooks/useDismiss'
import Icon from '@/shared/ui/Icon'
import { useAccountActions, type Mode } from './useAccountActions'
import type { Session } from './useSession'
import './account.css'

export default function AccountMenu({ session }: { session: Session }) {
  const t = useT()
  // Back from a refused GitHub/Google sign-in: open, so the reason shows.
  const [open, setOpen] = useState(session.returnError !== null)
  const [mode, setMode] = useState<Mode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const account = useAccountActions(session)
  useDismiss(root, open, () => setOpen(false))

  return (
    <div className="acct" ref={root}>
      <button className="acct-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {session.user ? t('account.user') : t('account.guest')}
        <Icon name={session.user ? 'user' : 'out'} />
      </button>
      {open && (
        <div className="acct-panel" role="dialog" aria-label={t('account.title')}>
          <div className="num">03</div>
          <div className="lbl">{t('account.title')}</div>

          {session.user ? (
            <>
              <p className="acct-row">{session.user.email}</p>
              <p className="acct-row acct-dim">{t('account.syncing')}</p>
              <button className="acct-row acct-act" onClick={account.signOut}>
                {t('account.signOut')}
              </button>
            </>
          ) : !session.available ? (
            <p className="acct-row">{t('account.localMode')}</p>
          ) : (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  account.submit(mode, email, password)
                }}
              >
                <label className="acct-row">
                  <input type="email" autoComplete="email" autoCapitalize="none" placeholder={t('account.emailPlaceholder')} aria-label={t('account.emailLabel')} value={email} onChange={(e) => setEmail(e.target.value)} />
                </label>
                <label className="acct-row">
                  <input
                    type="password"
                    autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
                    placeholder={t('account.passwordPlaceholder')}
                    aria-label={t('account.passwordLabel')}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
                <button type="submit" className="acct-row acct-act" disabled={account.busy}>
                  {mode === 'signUp' ? t('account.signUp') : t('account.signIn')}
                </button>
              </form>
              <button className="acct-row acct-act acct-dim" onClick={() => setMode((m) => (m === 'signUp' ? 'signIn' : 'signUp'))}>
                {mode === 'signUp' ? t('account.toSignIn') : t('account.toSignUp')}
              </button>
              {session.providers.map((p) => (
                <button key={p} className="acct-row acct-act" disabled={account.busy} onClick={() => account.signInWithProvider(p)}>
                  {t(`account.${p}`)}
                </button>
              ))}
              <p className="acct-row acct-dim">{t('account.keepsLocal')}</p>
            </>
          )}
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
