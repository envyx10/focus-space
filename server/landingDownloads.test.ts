import { expect, it } from 'vitest'
import { offerFor, parseDownloads } from '../landing/src/downloads'
import { INSTALLERS, listDownloads } from './downloads'

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
const LINUX = 'Mozilla/5.0 (X11; Linux x86_64)'
const ALL = 'focus-space-setup.exe 28032028, focus-space.AppImage 174900000, focus-space.deb 29100000'

it('offers nothing until the server says there is something', () => {
  for (const list of [null, undefined, '', 'other.exe 12', 'focus-space.deb', 'focus-space.deb 0', 'toString 5']) expect(parseDownloads(list), String(list)).toBeNull()
  expect(offerFor(null, WINDOWS)).toBeNull()
})

it('knows every installer the server can have, with its address and size', () => {
  expect(parseDownloads(ALL)).toEqual({
    windows: { url: '/descargar/focus-space-setup.exe', size: '28 MB' },
    appimage: { url: '/descargar/focus-space.AppImage', size: '175 MB' },
    deb: { url: '/descargar/focus-space.deb', size: '29 MB' },
  })
})

it('reads what the server writes', async () => {
  const list = await listDownloads(async () => ({ body: new Blob(), size: 5_000_000, modified: 1 }))
  expect(Object.values(parseDownloads(list)!).map((d) => d.url)).toEqual(INSTALLERS.map((name) => `/descargar/${name}`))
})

it('offers each visitor the one for their system, and none where there is no app', () => {
  const all = parseDownloads(ALL)
  // Windows' goes through the page that says what Windows will warn about.
  expect(offerFor(all, WINDOWS)).toMatchObject({ system: 'Windows', url: '/descargar/windows', fine: 'Gratis · beta · Windows 10 y 11 · 28 MB' })
  expect(offerFor(all, LINUX)).toMatchObject({ system: 'Linux', url: '#desktop', fine: 'Gratis · beta · AppImage y .deb' })
  expect(offerFor(all, WINDOWS, 'en')?.fine).toBe('Free · beta · Windows 10 and 11 · 28 MB')
  expect(offerFor(all, LINUX, 'en')?.fine).toBe('Free · beta · AppImage and .deb')
  for (const ua of ['Mozilla/5.0 (Linux; Android 15)', 'Mozilla/5.0 (iPhone)', 'Mozilla/5.0 (Macintosh)']) expect(offerFor(all, ua), ua).toBeNull()
})

it('does not offer a system whose installer is missing', () => {
  expect(offerFor(parseDownloads('focus-space-setup.exe 28032028'), LINUX)).toBeNull()
  expect(offerFor(parseDownloads('focus-space.deb 29100000'), WINDOWS)).toBeNull()
  expect(offerFor(parseDownloads('focus-space.deb 29100000'), LINUX)?.fine).toBe('Gratis · beta · .deb')
})
