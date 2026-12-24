import { describe, expect, it } from 'vitest'
import { precacheList, type Built } from './precache-plugin.ts'

const chunk = (fileName: string, facadeModuleId: string | null, imports: string[] = [], css: string[] = [], isEntry = false): Built => ({
  type: 'chunk',
  fileName,
  isEntry,
  facadeModuleId,
  imports,
  viteMetadata: { importedCss: new Set(css) },
})
const asset = (fileName: string, from: string): Built => ({ type: 'asset', fileName, originalFileNames: [from] })
const bundle = Object.fromEntries(
  [
    chunk('assets/index-a.js', '/repo/index.html', [], ['assets/index-a.css'], true),
    asset('assets/index-a.css', 'index.html'),
    chunk('assets/MobileApp-b.js', 'C:\\repo\\src\\app\\mobile\\MobileApp.tsx', ['assets/index-a.js', 'assets/Sheet-c.js'], ['assets/MobileApp-b.css']),
    asset('assets/MobileApp-b.css', 'src/app/mobile/MobileApp.tsx'),
    chunk('assets/Sheet-c.js', null, ['assets/index-a.js']),
    chunk('assets/Scene3D-d.js', '/repo/src/features/visual/Scene3D.tsx', ['assets/index-a.js']),
    chunk('assets/700-e.js', '/repo/node_modules/@fontsource/syne/700.css'),
    asset('assets/700-e.css', 'node_modules/@fontsource/syne/700.css'),
    asset('assets/syne-latin-700-normal-f.woff2', 'node_modules/@fontsource/syne/files/syne-latin-700-normal.woff2'),
    asset('assets/syne-latin-700-normal-f.woff', 'node_modules/@fontsource/syne/files/syne-latin-700-normal.woff'),
    asset('assets/syne-latin-ext-700-normal-g.woff2', 'node_modules/@fontsource/syne/files/syne-latin-ext-700-normal.woff2'),
    asset('assets/syne-greek-700-normal-h.woff2', 'node_modules/@fontsource/syne/files/syne-greek-700-normal.woff2'),
    chunk('assets/BoardCanvas-i.js', '/repo/src/features/board/BoardCanvas.tsx', ['assets/index-a.js'], ['assets/BoardCanvas-i.css']),
    asset('assets/BoardCanvas-i.css', 'src/features/board/BoardCanvas.tsx'),
    chunk('assets/RichEditor-j.js', '/repo/src/features/tasks/editor/RichEditor.tsx', ['assets/index-a.js']),
    asset('assets/Assistant-Bold-k.woff2', 'node_modules/@excalidraw/excalidraw/dist/prod/fonts/Assistant/Assistant-Bold.woff2'),
    asset('version.json', 'version.json'),
  ].map((f) => [f.fileName, f]),
)

describe('precache.json', () => {
  const list = precacheList(bundle)

  it('starts with the page, at the address the worker looks up offline', () => {
    expect(list[0]).toBe('/app')
  })

  it('has the entry, the phone shell and the sphere with what they import, though index.html names only the entry', () => {
    for (const file of ['index-a.js', 'index-a.css', 'MobileApp-b.js', 'MobileApp-b.css', 'Sheet-c.js', 'Scene3D-d.js']) expect(list).toContain(`/assets/${file}`)
  })

  it('has the bell: a phase that ends offline still rings', () => {
    expect(list).toContain('/sounds/chime.mp3')
    expect(list.filter((file) => file.startsWith('/sounds/'))).toHaveLength(1)
  })

  it('has the typefaces in the Latin alphabet, woff2 only, and the icons and manifest', () => {
    for (const file of ['/assets/700-e.js', '/assets/700-e.css', '/assets/syne-latin-700-normal-f.woff2', '/favicon.svg', '/manifest.webmanifest', '/icon-512.png']) expect(list).toContain(file)
    expect(list.filter((file) => /woff/.test(file))).toHaveLength(1)
  })

  it('leaves out the whiteboard, the editor and anything else loaded on demand', () => {
    expect(list.filter((file) => /Board|RichEditor|Assistant|version/.test(file))).toEqual([])
    expect(list).toHaveLength(14)
    expect(new Set(list).size).toBe(list.length)
  })
})
