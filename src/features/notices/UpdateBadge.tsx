import { useI18n } from '@/i18n'
import Icon from '@/shared/ui/Icon'
import { useUpdateAvailable } from './useUpdateAvailable'
import './notices.css'

type Props = { available?: boolean; variant?: 'pill' | 'bar' }

/**
 * Shown once a newer deploy is live: one press reloads into it. It can't be dismissed, but it is small and sits
 * where nothing else does: a pill beside the brand in the desktop header, or a strip above the phone's tab bar.
 */
export default function UpdateBadge({ available, variant = 'pill' }: Props) {
  const { t } = useI18n()
  const checked = useUpdateAvailable()
  if (!(available ?? checked)) return null
  return (
    <button
      type="button"
      className={variant === 'bar' ? 'upd upd-bar' : 'upd'}
      title={t('notice.updateText')}
      aria-label={`${t('notice.updateTitle')}. ${t('notice.updateReload')}`}
      onClick={() => location.reload()}
    >
      <span className="upd-dot" aria-hidden="true" />
      <span className="upd-label">{t('notice.updateShort')}</span>
      <span className="upd-action">
        {t('notice.updateReload')}
        <Icon name="refresh" />
      </span>
    </button>
  )
}
