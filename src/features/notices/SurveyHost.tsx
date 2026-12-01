import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { FEEDBACK_ON, onSurvey, openedFromLink, surveySent } from './survey'
import SurveyDialog from './SurveyDialog'

/**
 * Keeps the ideas dialog, mounted once in App above both shells. Whatever opens it (the first-visit card,
 * Settings, a ?survey link) may unmount meanwhile, like the Settings panel closing or the shell switching at the
 * breakpoint; the dialog, and what was typed in it, stays.
 *
 * `themeStyle`: the accent, display font and text size (--sv-zoom) of each shell's root. The dialog lives in
 * document.body, outside both, so it gets them here; without them it would use the default accent and size.
 */
export default function SurveyHost({ themeStyle }: { themeStyle?: CSSProperties }) {
  // The ?survey link is read once per page load (openedFromLink), so a remount of this host doesn't reopen it.
  const [open, setOpen] = useState(() => FEEDBACK_ON && openedFromLink())
  // What had focus when the dialog opened: focus goes back there on close.
  const opener = useRef<HTMLElement | null>(null)
  useEffect(() => {
    return onSurvey('open', () => {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      setOpen(true)
    })
  }, [])

  const close = () => {
    setOpen(false)
    // The opener may be gone (the Settings panel closes itself first): then the settings button, never the page top.
    const back = opener.current?.isConnected ? opener.current : document.querySelector<HTMLElement>('.set-btn')
    back?.focus()
  }

  if (!open) return null
  return createPortal(<SurveyDialog onClose={close} onSent={surveySent} style={themeStyle} />, document.body)
}
