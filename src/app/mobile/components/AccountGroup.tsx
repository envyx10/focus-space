import { useState } from 'react'
import { useAccountActions, type Mode } from '@/features/auth/useAccountActions'
import type { Session } from '@/features/auth/useSession'
import { useT } from '@/i18n'
import Icon from '@/shared/ui/Icon'
import { Group } from './SettingsControls'

/** The account as the first settings group: signed in (and syncing), the ways to sign in, or local mode. */
export default function AccountGroup({ session }: { session: Session }) {
  const t = useT()
  const [mode, setMode] = useState<Mode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const account = useAccountActions(session)

  return (
    <Group title={t('account.title')}>
      {session.user ? (
        <>
          <div className="m-rowset">
            <span className="m-rowset-label">
              {session.user.email}
              <small>{t('account.syncing')}</small>
            </span>
            <Icon name="user" />
          </div>
          <button className="m-rowset m-link" onClick={account.signOut}>
            {t('account.signOut')}
          </button>
        </>
      ) : !session.available ? (
        <p className="m-rowset m-note">{t('account.localMode')}</p>
      ) : (
        <>
          <p className="m-rowset m-note">{t('m.accountPitch')}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              account.submit(mode, email, password)
            }}
          >
            <div className="m-rowset m-inline-form">
              <input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" placeholder={t('account.emailPlaceholder')} aria-label={t('account.emailLabel')} value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="m-rowset m-inline-form">
              <input
                type="password"
                autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
                enterKeyHint="go"
                placeholder={t('account.passwordPlaceholder')}
                aria-label={t('account.passwordLabel')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="submit" disabled={account.busy}>
                {mode === 'signUp' ? t('account.signUp') : t('account.signIn')}
              </button>
            </div>
          </form>
          <button className="m-rowset m-link" onClick={() => setMode((m) => (m === 'signUp' ? 'signIn' : 'signUp'))}>
            {mode === 'signUp' ? t('account.toSignIn') : t('account.toSignUp')}
          </button>
          {session.providers.map((p) => (
            <button key={p} className="m-rowset m-link" disabled={account.busy} onClick={() => account.signInWithProvider(p)}>
              {t(`account.${p}`)}
              <Icon name="out" />
            </button>
          ))}
          <p className="m-rowset m-note">{t('account.keepsLocal')}</p>
        </>
      )}
      {account.message && (
        <p className="m-rowset m-note is-accent" role="status">
          {account.message}
        </p>
      )}
    </Group>
  )
}
