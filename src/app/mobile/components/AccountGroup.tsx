import { manageAccount } from '@/features/auth/accountDialogBus'
import { openLogin } from '@/features/auth/loginRoute'
import { useAccountActions } from '@/features/auth/useAccountActions'
import type { Session } from '@/features/auth/useSession'
import { useT } from '@/i18n'
import Icon from '@/shared/ui/Icon'
import { Group } from './SettingsControls'

/** The account as the first settings group: signed in (and syncing), a way into the sign-in page, or local mode. */
export default function AccountGroup({ session }: { session: Session }) {
  const t = useT()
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
          <button className="m-rowset m-link" onClick={manageAccount}>
            {t('account.manage')}
          </button>
          <button className="m-rowset m-link" onClick={account.signOut}>
            {t('account.signOut')}
          </button>
        </>
      ) : !session.available ? (
        <p className="m-rowset m-note">{t('account.localMode')}</p>
      ) : (
        <>
          <p className="m-rowset m-note">{t('m.accountPitch')}</p>
          <button className="m-rowset m-link" onClick={openLogin}>
            {t('auth.cta')}
            <Icon name="out" />
          </button>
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
