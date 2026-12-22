import { offerFor, parseDownloads } from '~/downloads'
import type { SceneId } from '~/field/scenes'

/** Built for the app's own server, which has it under /conoce/ (and at / with LANDING_HOME). */
const OWN_SERVER = import.meta.env.BASE_URL !== '/'
/**
 * Where "Abrir la app" goes. Served by the app's own server, to that same server; anywhere else, to the
 * deployed app (VITE_APP_URL overrides it), and in dev to the local one on :5173.
 */
export const APP_URL: string =
  OWN_SERVER ? '/app' : import.meta.env.VITE_APP_URL || (import.meta.env.DEV ? 'http://localhost:5173' : 'https://focuspace.es/app')
export const PRIVACY_URL = OWN_SERVER ? '/privacy' : 'https://focuspace.es/privacy'
export const REPO_URL = 'https://github.com/envyx10/focus-space'

/** The desktop app's installers this server has (server/app.ts writes them in the page); null when there are none. */
export const DESKTOP = parseDownloads(document.querySelector<HTMLMetaElement>('meta[name="focus-space-downloads"]')?.content)
export const OFFER = offerFor(DESKTOP, navigator.userAgent)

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
