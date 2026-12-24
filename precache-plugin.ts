import type { Plugin } from 'vite'

/** What the list is made from: the build's files, as Rollup describes them (only what is read here). */
export type Built =
  | { type: 'chunk'; fileName: string; isEntry: boolean; facadeModuleId: string | null; imports: string[]; viteMetadata?: { importedCss: Set<string> } }
  | { type: 'asset'; fileName: string; originalFileNames: string[] }

/**
 * In public/, not in the bundle: what the page's <head> and an installed app ask for, and the bell (60 kB). The timer
 * asks for it only when a phase ends: without it here, a Pomodoro run offline after a single visit ended in silence.
 */
const PUBLIC = ['/favicon.svg', '/manifest.webmanifest', '/icon-512.png', '/sounds/chime.mp3']
/**
 * The lazy chunks the first screen needs although index.html does not name them: the phone shell (without it a phone
 * would open on a blank page) and the sphere. three.js comes with the sphere and is half the list's weight, but nearly
 * every visit downloads it right after the first paint anyway, and the app without its sphere is not the app.
 */
const SHELL = ['src/app/mobile/MobileApp.tsx', 'src/features/visual/Scene3D.tsx']
const FONTSOURCE = 'node_modules/@fontsource/'

/**
 * The app's shell: what public/sw.js stores when it installs, so the app opens offline from the first visit (on that
 * visit everything loads before the worker is in charge, and nothing passes through it). Decided here, file by file:
 *
 * - /app, the page itself (the address the worker's offline fallback looks up);
 * - the entry script and its styles, the chunks in SHELL, and what those import;
 * - the interface's typefaces and the five of the clock, Latin alphabet only, woff2 only;
 * - PUBLIC.
 *
 * Left out, stored as before once they are used with the worker in charge: the whiteboard (Excalidraw, over 1 MB), the
 * description editor (TipTap), the ambient sounds, the typefaces' other alphabets and the languages of the whiteboard.
 */
export function precacheList(bundle: Record<string, Built>): string[] {
  const files = Object.values(bundle)
  const chunks = files.filter((f) => f.type === 'chunk')
  const from = (path: string) => (id: string | null) => !!id?.replaceAll('\\', '/').includes(path)
  const starts = chunks.filter((c) => c.isEntry || SHELL.some((path) => from(path)(c.facadeModuleId)) || from(FONTSOURCE)(c.facadeModuleId))
  const out = new Set<string>()
  const take = (fileName: string) => {
    if (out.has(fileName)) return
    out.add(fileName)
    const chunk = bundle[fileName]
    if (chunk?.type !== 'chunk') return
    chunk.viteMetadata?.importedCss.forEach(take)
    chunk.imports.forEach(take)
  }
  starts.forEach((c) => take(c.fileName))
  for (const f of files) {
    if (f.type !== 'asset' || !f.originalFileNames.some((name) => from(FONTSOURCE)(name))) continue
    if (/\.css$/.test(f.fileName) || /-latin-\d+-normal[^/]*\.woff2$/.test(f.fileName)) out.add(f.fileName)
  }
  return ['/app', ...[...out].sort().map((fileName) => `/${fileName}`), ...PUBLIC]
}

/** Writes the list to /precache.json, which the worker reads when it installs. */
export const precachePlugin = (): Plugin => ({
  name: 'focus-space:precache',
  apply: 'build',
  enforce: 'post', // after Vite has given every chunk its styles
  generateBundle(_options, bundle) {
    const list = precacheList(bundle as unknown as Record<string, Built>)
    // The entry and the phone shell at the very least: a list without them would pass for a working one.
    if (list.length < PUBLIC.length + 4) this.error('precache: the build no longer looks as expected, the list would be empty')
    this.emitFile({ type: 'asset', fileName: 'precache.json', source: JSON.stringify(list) })
  },
})
