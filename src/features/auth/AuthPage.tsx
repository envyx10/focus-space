import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useT } from '@/i18n'
import { MIN_PASSWORD, useAccountActions, type Mode } from './useAccountActions'
import type { Provider, Session } from './useSession'
import './auth-page.css'

const PROVIDER_ORDER: Provider[] = ['google', 'github']
const ROWS = [
  ['auth.row1Title', 'auth.row1'],
  ['auth.row2Title', 'auth.row2'],
  ['auth.row3Title', 'auth.row3'],
] as const

const two = (n: number) => String(n).padStart(2, '0')

/** The local time, as the app's big clock shows it: hours, the accent colon, minutes, and the seconds beside. */
function LiveClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="auth-clock" aria-hidden="true">
      <span>{two(now.getHours())}</span>
      <span className="auth-colon">
        <i />
        <i />
      </span>
      <span className="auth-min">{two(now.getMinutes())}</span>
      <sup>{two(now.getSeconds())}</sup>
    </div>
  )
}

function ProviderMark({ provider }: { provider: Provider }) {
  if (provider === 'github') {
    return (
      <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
        <path
          fill="currentColor"
          d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
        />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

/** The sign-in page: a full screen over the app (which keeps running behind it), at /login. */
export default function AuthPage({
  session,
  onClose,
  visual,
  style,
}: {
  session: Session
  onClose: () => void
  /** The app's 3D sphere, behind the clock (none in calm mode). */
  visual?: ReactNode
  style?: CSSProperties
}) {
  const t = useT()
  const id = useId()
  const [mode, setMode] = useState<Mode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const account = useAccountActions(session)
  const root = useRef<HTMLDivElement>(null)
  const providers = PROVIDER_ORDER.filter((p) => session.providers.includes(p))

  useEffect(() => {
    root.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="auth-page" ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} data-block-shortcuts style={style}>
      <header className="auth-top">
        <span className="auth-brand">Focus/Space</span>
        <button type="button" className="auth-back" onClick={onClose}>
          {t('auth.back')}
        </button>
      </header>

      <div className="auth-body">
        <aside className="auth-intro">
          {visual && <div className="auth-orb">{visual}</div>}
          <p className="auth-kicker">
            <span>03</span> {t('auth.kicker')}
          </p>
          <LiveClock />
          <p className="auth-headline">
            {t('auth.headline1')} <em>{t('auth.headline2')}</em>
          </p>
          <ol className="auth-rows">
            {ROWS.map(([title, text], i) => (
              <li key={title}>
                <span className="auth-row-num">{two(i + 1)}</span>
                <span className="auth-row-title">{t(title)}</span>
                <span className="auth-row-text">{t(text)}</span>
              </li>
            ))}
          </ol>
          <p className="auth-note">{t('auth.note')}</p>
        </aside>

        <section className="auth-card">
          <div className="auth-tabs" role="group" aria-label={t('account.title')}>
            {(['signIn', 'signUp'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => {
                  if (m !== mode) account.clear()
                  setMode(m)
                }}
              >
                {t(m === 'signIn' ? 'auth.tabSignIn' : 'auth.tabSignUp')}
              </button>
            ))}
          </div>

          <h1 id={`${id}-title`} className="auth-title">
            {t(mode === 'signIn' ? 'auth.titleSignIn' : 'auth.titleSignUp')}
          </h1>

          {providers.length > 0 && (
            <>
              <div className="auth-providers">
                {providers.map((p) => (
                  <button key={p} type="button" className="auth-provider" disabled={account.busy} onClick={() => account.signInWithProvider(p)}>
                    <ProviderMark provider={p} />
                    {t(p === 'google' ? 'auth.google' : 'auth.github')}
                  </button>
                ))}
              </div>
              <p className="auth-or">
                <span>{t('auth.or')}</span>
              </p>
            </>
          )}

          <form
            className="auth-form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              account.submit(mode, email, password)
            }}
          >
            <label className="auth-field">
              <span>{t('account.emailLabel')}</span>
              <input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="auth-field">
              <span>{t('account.passwordLabel')}</span>
              <input
                type="password"
                autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
                minLength={mode === 'signUp' ? MIN_PASSWORD : undefined}
                enterKeyHint="go"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {/* Always laid out, so switching tabs keeps the card's height. */}
              <small className={mode === 'signUp' ? undefined : 'auth-hidden'} aria-hidden={mode !== 'signUp'}>
                {t('auth.passwordHint')}
              </small>
            </label>
            {account.message && (
              <p className="auth-msg" role="status">
                {account.message}
              </p>
            )}
            <button type="submit" className="auth-submit" disabled={account.busy}>
              {t(mode === 'signIn' ? 'auth.submitSignIn' : 'auth.submitSignUp')}
            </button>
          </form>

          <p className="auth-foot">
            <a href="/privacy" target="_blank" rel="noopener">
              {t('auth.privacy')}
            </a>
          </p>
        </section>
      </div>
    </div>
  )
}
