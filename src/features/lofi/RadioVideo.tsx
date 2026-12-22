import { useT } from '@/i18n'
import type { Lofi } from './useYouTubeLofi'
import './radio-video.css'

/** The radio's YouTube player, in sight while it plays: nothing may cover it, and it can't be smaller than 200×200. */
export default function RadioVideo({ lofi }: { lofi: Pick<Lofi, 'slot' | 'shown'> }) {
  const t = useT()
  return (
    <section className="radio-video" hidden={!lofi.shown} aria-label={t('lofi.video')}>
      <div ref={lofi.slot} />
    </section>
  )
}
