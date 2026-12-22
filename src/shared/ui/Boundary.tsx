import { Component, type ReactNode } from 'react'
import { useT } from '@/i18n'
import './boundary.css'

/** What a part that failed leaves in its place: what happened and the way out. */
export function Broken({ whole = false }: { whole?: boolean }) {
  const t = useT()
  return (
    <div className={`broken${whole ? ' is-whole' : ''}`} role="alert">
      <p>{t(whole ? 'broken.app' : 'broken.part')}</p>
      <button className="btn primary" onClick={() => location.reload()}>
        {t('broken.reload')}
      </button>
    </div>
  )
}

type Props = { children: ReactNode; /** Shown instead of what failed; `null` for something decorative. */ fallback?: ReactNode }

/**
 * Keeps a failure to the part that had it. Without one, React takes the whole app off the screen: a piece loaded on
 * demand fails when offline, or in a tab older than the last deploy, whose files are gone.
 */
export default class Boundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  render() {
    if (!this.state.failed) return this.props.children
    return this.props.fallback === undefined ? <Broken /> : this.props.fallback
  }
}
