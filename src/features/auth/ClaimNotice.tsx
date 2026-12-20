import { useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '@/i18n'
import type { Claim } from './useClaim'
import '@/features/notices/survey.css'

/**
 * After a Google/GitHub sign-in took over an account made with a password nobody had proved (server/accounts.ts,
 * claimEmail), the data already in it may have been put there by whoever set that password. Its owner chooses: keep
 * it, or discard it. Until they answer, nothing of this browser syncs with the account (useClaim), so discarding
 * removes only what was there before and the browser's own tasks and settings go up afterwards.
 */
export default function ClaimNotice({ claim, style }: { claim: Claim; style?: CSSProperties }) {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const pending = claim.status === 'pending'

  const answer = async (discard: boolean) => {
    setBusy(true)
    try {
      await claim.answer(discard)
    } catch {
      // unreachable: the question stays until it can be answered
    } finally {
      setBusy(false)
    }
  }

  if (!pending) return null
  return createPortal(
    <div className="sv-layer" style={style} data-block-shortcuts>
      <div className="sv-backdrop" aria-hidden="true" />
      <div className="sv-dialog" role="alertdialog" aria-modal="true" aria-labelledby="claim-title" aria-describedby="claim-text">
        <header className="sv-head">
          <div>
            <p className="sv-title" id="claim-title">
              {t('claim.title')}
            </p>
            <p className="sv-lead" id="claim-text">
              {t('claim.text')}
            </p>
          </div>
        </header>
        <footer className="sv-foot">
          <button type="button" className="sv-btn" disabled={busy} onClick={() => void answer(true)}>
            {t('claim.discard')}
          </button>
          <button type="button" className="sv-btn sv-send" disabled={busy} autoFocus onClick={() => void answer(false)}>
            {t('claim.keep')}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
