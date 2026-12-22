import { createReadStream, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/** Where the board finds its typefaces (BoardCanvas sets EXCALIDRAW_ASSET_PATH to this). Under /assets/, so a missing one is a real 404. */
const BASE = 'assets/board/fonts'
/**
 * Xiaolai (13 MB, Chinese) stays out: without it that text uses the system's font. So does Liberation, version 1 in the
 * package and so under the GPL, not the OFL: Excalidraw only uses it when it draws on a server. Notices: fonts-licenses.txt.
 */
export const BOARD_FONTS = ['Assistant', 'Cascadia', 'ComicShanns', 'Excalifont', 'Lilita', 'Nunito', 'Virgil']

/** Serves Excalidraw's typefaces from the app itself: by default they come from a CDN, which our CSP refuses. */
export function boardFontsPlugin(): Plugin {
  let root = ''
  let dir = ''
  const files = () => BOARD_FONTS.flatMap((family) => readdirSync(join(dir, family)).map((file) => `${family}/${file}`))
  return {
    name: 'focus-space:board-fonts',
    enforce: 'pre', // before Vite resolves the trimming modules itself
    configResolved(config) {
      root = config.root
      dir = join(config.root, 'node_modules/@excalidraw/excalidraw/dist/prod/fonts')
    },
    // Its font trimming can't run under our CSP: see the stand-in.
    resolveId(source) {
      if (/\/subset-(worker|shared)\.chunk\.js$/.test(source)) return join(root, 'src/features/board/fontsWhole.ts')
    },
    // Excalidraw adds its CDN to every typeface as a second address, and just naming it breaks the CSP: ours again.
    transform(code, id) {
      if (!id.replaceAll('\\', '/').includes('@excalidraw/excalidraw/dist/prod/')) return
      if (code.includes('Skipped glyph subsetting')) this.error('board-fonts: Excalidraw loads its font trimming in a new way')
      if (!code.includes('https://esm.sh/')) return
      const out = code.replace(/`https:\/\/esm\.sh\/[^`]*`[^`]*`:[^`]*\/dist\/prod\/`/, '`${window.location.origin}/assets/board/`')
      if (out.includes('https://esm.sh/')) this.error('board-fonts: Excalidraw names its CDN in a new way')
      return { code: out, map: null }
    },
    configureServer(server) {
      const known = new Set(files())
      server.middlewares.use(`/${BASE}/`, (req, res, next) => {
        const file = (req.url ?? '').split('?')[0]!.replace(/^\//, '')
        if (!known.has(file)) return next()
        res.setHeader('content-type', 'font/woff2')
        createReadStream(join(dir, file)).pipe(res)
      })
    },
    generateBundle() {
      for (const file of files()) this.emitFile({ type: 'asset', fileName: `${BASE}/${file}`, source: readFileSync(join(dir, file)) })
    },
  }
}
