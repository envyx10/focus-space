import type { SceneId } from '~/field/scenes'

/**
 * Where "Abrir la app" goes. Served by the app's own server at /conoce/, to that same server; anywhere else, to the
 * deployed app (VITE_APP_URL overrides it), and in dev to the local one on :5173.
 */
export const APP_URL: string =
  import.meta.env.BASE_URL !== '/' ? '/' : import.meta.env.VITE_APP_URL || (import.meta.env.DEV ? 'http://localhost:5173' : 'https://focuspace.es')
export const PRIVACY_URL = `${APP_URL.replace(/\/$/, '')}/privacy`
export const REPO_URL = 'https://github.com/envyx10/focus-space'

/**
 * The desktop app's downloads: VITE_DOWNLOADS_URL is the folder with the three files. Until it is set at build time
 * there is nothing to download, so the page shows the app as on its way and offers no download anywhere.
 */
const DOWNLOADS = import.meta.env.VITE_DOWNLOADS_URL?.replace(/\/$/, '')
export const DESKTOP = DOWNLOADS
  ? {
      windows: { url: `${DOWNLOADS}/focus-space-setup.exe`, size: '28 MB' },
      appimage: { url: `${DOWNLOADS}/focus-space.AppImage`, size: '175 MB' },
      deb: { url: `${DOWNLOADS}/focus-space.deb`, size: '29 MB' },
    }
  : null

const ua = navigator.userAgent
/** The download the cover and the close offer: none on a phone or a Mac, where there is no app to install. */
export const OFFER: { system: 'Windows' | 'Linux'; url: string; fine: string } | null = !DESKTOP
  ? null
  : /Windows/.test(ua)
    ? { system: 'Windows', url: DESKTOP.windows.url, fine: `Gratis · beta · Windows 10 y 11 · ${DESKTOP.windows.size}` }
    : /Linux/.test(ua) && !/Android/.test(ua)
      ? { system: 'Linux', url: '#desktop', fine: 'Gratis · beta · AppImage y .deb' }
      : null

export const CHAPTERS: { anchor: string; n: string; name: string; scenes: SceneId[] }[] = [
  { anchor: 'top', n: '01', name: 'Portada', scenes: ['hero'] },
  { anchor: 'features', n: '02', name: 'Todo en su sitio', scenes: ['f-timer', 'f-tasks', 'f-sound', 'f-focus', 'f-personal', 'f-mobile'] },
  { anchor: 'rhythm', n: '03', name: 'El ritmo', scenes: ['rhythm'] },
  { anchor: 'breathe', n: '04', name: 'Respira', scenes: ['breathe'] },
  { anchor: 'desktop', n: '05', name: 'En tu escritorio', scenes: ['desktop'] },
  { anchor: 'details', n: '06', name: 'Los detalles', scenes: ['details'] },
  { anchor: 'faq', n: '07', name: 'Preguntas', scenes: ['faq'] },
  { anchor: 'enter', n: '08', name: 'Entra', scenes: ['enter'] },
]

export const chapterOf = (scene: SceneId) => CHAPTERS.findIndex((c) => c.scenes.includes(scene))
