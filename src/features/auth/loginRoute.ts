import { useCallback, useEffect, useState } from 'react'
import { APP_PATH } from '@/shared/lib/appPath'

/** The sign-in page's address. The server and Netlify answer any path with the app, which shows the page here. */
export const LOGIN_PATH = '/login'
const CHANGE = 'focus-space:login-route'

const onLogin = () => location.pathname === LOGIN_PATH

/** Opens the sign-in page from anywhere (the account button, the phone's settings). */
export function openLogin(): void {
  if (onLogin()) return
  history.pushState({ login: true }, '', LOGIN_PATH)
  window.dispatchEvent(new Event(CHANGE))
}

/**
 * Whether the sign-in page is showing, and how to leave it. It follows the address, so Back closes it, a reload keeps
 * it, and /login can be linked to. A provider sign-in that came back refused also opens it, so the reason shows there.
 */
export function useLoginRoute(returnError: string | null) {
  const [open, setOpen] = useState(() => {
    if (returnError && !onLogin()) history.replaceState(history.state, '', LOGIN_PATH + location.search + location.hash)
    return onLogin()
  })

  useEffect(() => {
    const sync = () => setOpen(onLogin())
    window.addEventListener('popstate', sync)
    window.addEventListener(CHANGE, sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener(CHANGE, sync)
    }
  }, [])

  const close = useCallback(() => {
    if (!onLogin()) return
    // Opened from the app: going back keeps the history tidy. Landed on /login directly: replace it with the app.
    if ((history.state as { login?: boolean } | null)?.login) history.back()
    else {
      history.replaceState(null, '', APP_PATH + location.search + location.hash)
      setOpen(false)
    }
  }, [])

  return { open, close }
}
