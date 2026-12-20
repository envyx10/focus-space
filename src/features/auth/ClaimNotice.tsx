import { useEffect, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { TASKS_CHANGED_EVENT } from '@/features/tasks/data/serverRepo'
import { useT } from '@/i18n'
import '@/features/notices/survey.css'

const URL_CLAIM = '/api/account/claim'

/**
 * After a Google/GitHub sign-in took over an account made with a password nobody had proved (server/accounts.ts,
 * claimEmail), the data already in it may have been put there by whoever set that password. Its owner chooses: keep
 * it, or discard it and start from an empty account. Shown once, until they answer.
 */
export default function ClaimNotice({ userId, onDiscard, style }: { userId: string | null; onDiscard: () => void; style?: CSSProperties }) {
  const t = useT()
  // The account the question is pending for: another user (or none) after a sign-out or switch hides it.
  const [pendingFor, setPendingFor] = useState<string | null>(null)
  const pending = userId !== null && pendingFor === userId
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    fetch(URL_CLAIM)
      .then((r) => (r.ok ? (r.json() as Promise<{ pending?: unknown }>) : null))
      .then((d) => !cancelled && setPendingFor(d?.pending === true ? userId : null))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [userId])

  const answer = async (discard: boolean) => {
    setBusy(true)
    try {
      const res = await fetch(URL_CLAIM, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ discard }) })
      if (!res.ok) return
      if (discard) {
        // The account is empty now: the settings go back to the defaults (uploaded as its new ones) and the list reloads.
        onDiscard()
        dispatchEvent(new Event(TASKS_CHANGED_EVENT))
      }
      setPendingFor(null)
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
