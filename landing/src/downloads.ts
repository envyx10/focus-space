/** The desktop app's installers the server has, by its file names (server/downloads.ts), with what they weigh. */
export type Download = { url: string; size: string }
export type Desktop = { windows?: Download; appimage?: Download; deb?: Download }

const FILES: Record<string, keyof Desktop> = { 'focus-space-setup.exe': 'windows', 'focus-space.AppImage': 'appimage', 'focus-space.deb': 'deb' }

/**
 * What can be downloaded, from the list the server writes in the page ("focus-space-setup.exe 28032028, …"), or null
 * when there is nothing yet: the page then shows the app as on its way.
 */
export function parseDownloads(list: string | null | undefined): Desktop | null {
  const desktop: Desktop = {}
  for (const entry of (list ?? '').split(',')) {
    const [name, bytes] = entry.trim().split(' ')
    if (Object.hasOwn(FILES, name) && Number(bytes) > 0) desktop[FILES[name]] = { url: `/descargar/${name}`, size: `${Math.max(1, Math.round(Number(bytes) / 1e6))} MB` }
  }
  return Object.keys(desktop).length ? desktop : null
}

/** Where the Windows download starts: the page that says what Windows will warn about, and offers the web instead. */
export const WINDOWS_PAGE = '/descargar/windows'

export type Offer = { system: 'Windows' | 'Linux'; url: string; fine: string }

/** The download the cover and the close offer: none on a phone or a Mac, nor for a system with no installer yet. */
export function offerFor(desktop: Desktop | null, ua: string, lang: 'es' | 'en' = 'es'): Offer | null {
  const free = lang === 'es' ? 'Gratis' : 'Free'
  const and = lang === 'es' ? 'y' : 'and'
  if (desktop?.windows && /Windows/.test(ua)) return { system: 'Windows', url: WINDOWS_PAGE, fine: `${free} · beta · Windows 10 ${and} 11 · ${desktop.windows.size}` }
  const linux = [desktop?.appimage && 'AppImage', desktop?.deb && '.deb'].filter(Boolean)
  if (linux.length && /Linux/.test(ua) && !/Android/.test(ua)) return { system: 'Linux', url: '#desktop', fine: `${free} · beta · ${linux.join(` ${and} `)}` }
  return null
}
