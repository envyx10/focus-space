import { useEffect, useState } from 'react'

const CHECK_EVERY_MS = 30 * 60_000

/** The build id the server is serving now, or null when it can't be read (offline, dev). */
export async function fetchLatestBuild(): Promise<string | null> {
  try {
    const res = await fetch('/version.json', { cache: 'no-store' })
    if (!res.ok) return null
    const body: unknown = await res.json()
    const build = (body as { build?: unknown } | null)?.build
    return typeof build === 'string' ? build : null
  } catch {
    return null
  }
}

/**
 * True once a newer deploy is live than the one this tab runs. A focus app stays open for days, so it checks
 * on start, when the tab comes back to the front, and every half hour.
 */
export function useUpdateAvailable(current: string = __BUILD_ID__): boolean {
  const [available, setAvailable] = useState(false)
  useEffect(() => {
    if (!current || available) return
    let live = true
    const check = async () => {
      if (document.hidden) return
      const latest = await fetchLatestBuild()
      if (live && latest && latest !== current) setAvailable(true)
    }
    void check()
    const timer = setInterval(check, CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', check)
    return () => {
      live = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [current, available])
  return available
}
