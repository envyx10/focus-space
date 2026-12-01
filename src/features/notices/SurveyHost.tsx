import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { onSurvey, openedFromLink, surveySent } from './survey'
import SurveyDialog from './SurveyDialog'

/**
 * Keeps the ideas dialog, mounted once at the root of each shell. Whatever opens it (the first-visit card,
 * Settings, a ?survey link) may unmount meanwhile, like the Settings panel closing; the dialog stays.
 */
export default function SurveyHost() {
  const [open, setOpen] = useState(openedFromLink)
  useEffect(() => onSurvey('open', () => setOpen(true)), [])
  if (!open) return null
  return createPortal(<SurveyDialog onClose={() => setOpen(false)} onSent={surveySent} />, document.body)
}
