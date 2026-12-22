import { useT } from '@/i18n'
import Icon from '@/shared/ui/Icon'
import { Broken } from '@/shared/ui/Boundary'

/** In place of the breathing guide when it can't be loaded: the timer behind it goes on, so it can also be closed. */
export default function BreathFailed({ onClose }: { onClose: () => void }) {
  const t = useT()
  return (
    <div className="br-failed">
      <div>
        <Broken />
        <button className="btn" onClick={onClose}>
          {t('break.closeShort')} <Icon name="close" />
        </button>
      </div>
    </div>
  )
}
