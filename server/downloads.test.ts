import { Blob } from 'node:buffer' // jsdom's has no stream()
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp, type Files } from './app'
import { type Downloads, INSTALLERS } from './downloads'

const uploaded = new Map<string, { text: string; modified: number }>()
const downloads: Downloads = async (name) => {
  const file = uploaded.get(name)
  return file ? { body: new Blob([file.text]) as unknown as globalThis.Blob, size: file.text.length, modified: file.modified } : null
}
const files: Files = async (path) =>
  path === '/index.html' || path === '/conoce/index.html' ? new Response(`<head></head>${path}`, { headers: { etag: 'W/"v1"' } }) : null
const store = { save() {}, ping() {} }
const app = createApp({ store, files, downloads })
const get = (path: string, headers: Record<string, string> = {}, method = 'GET') => app(new Request(`http://focus.example${path}`, { method, headers }))

const EXE = '/descargar/focus-space-setup.exe'

beforeEach(() => {
  uploaded.clear()
  uploaded.set('focus-space-setup.exe', { text: '0123456789', modified: 1000 })
})

describe('GET /descargar', () => {
  it('sends the installer as a file, with its size, and keeps the proxy from compressing it', async () => {
    const res = await get(EXE)
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('0123456789')
    expect(Object.fromEntries(res.headers)).toMatchObject({
      'content-length': '10',
      'content-disposition': 'attachment; filename="focus-space-setup.exe"',
      'content-type': 'application/octet-stream',
      'content-encoding': 'identity',
      'x-content-type-options': 'nosniff',
    })
  })

  it('answers HEAD without the file', async () => {
    const res = await get(EXE, {}, 'HEAD')
    expect(res.headers.get('content-length')).toBe('10')
    expect(await res.text()).toBe('')
  })

  it.each([
    ['bytes=4-', 206, '456789', 'bytes 4-9/10'],
    ['bytes=2-3', 206, '23', 'bytes 2-3/10'],
    ['bytes=-3', 206, '789', 'bytes 7-9/10'],
    ['bytes=8-99', 206, '89', 'bytes 8-9/10'],
    ['bytes=10-', 416, '', 'bytes */10'],
    ['bytes=5-2', 416, '', 'bytes */10'],
    ['bytes=0-1,4-5', 200, '0123456789', null],
    ['bytes=-', 200, '0123456789', null],
  ])('goes on with a download cut half way: %s', async (range, status, text, content) => {
    const res = await get(EXE, { range })
    expect([res.status, await res.text(), res.headers.get('content-range')]).toEqual([status, text, content])
  })

  it('starts again when a new version came out meanwhile', async () => {
    const etag = (await get(EXE)).headers.get('etag')!
    expect((await get(EXE, { range: 'bytes=4-', 'if-range': etag })).status).toBe(206)
    expect((await get(EXE, { 'if-none-match': etag })).status).toBe(304)
    uploaded.set('focus-space-setup.exe', { text: 'abcdefghij', modified: 2000 })
    const res = await get(EXE, { range: 'bytes=4-', 'if-range': etag })
    expect([res.status, await res.text()]).toEqual([200, 'abcdefghij'])
  })

  it('has nothing but the installers that were uploaded', async () => {
    for (const path of ['/descargar/focus-space.deb', '/descargar/feedback.db', '/descargar/../feedback.db', '/descargar/%2e%2e%2ffeedback.db', '/descargar/focus-space-setup.exe/x']) {
      const res = await get(path)
      expect(await res.text(), path).not.toContain('0123456789')
      expect(res.status === 404 || path.includes('/../'), path).toBe(true)
    }
    expect((await get(EXE, {}, 'POST')).status).toBe(405)
  })

  it('has short addresses to share', async () => {
    expect((await get('/descargar/windows')).headers.get('location')).toBe(EXE)
    for (const path of ['/descargar', '/descargar/', '/descargar/linux']) expect((await get(path)).headers.get('location'), path).toBe('/conoce#desktop')
  })
})

describe('what the landing is told', () => {
  it('says which installers there are and how big, and nothing when there are none', async () => {
    uploaded.set('focus-space.deb', { text: 'deb', modified: 1 })
    const res = await get('/conoce')
    expect(await res.text()).toContain('<meta name="focus-space-downloads" content="focus-space-setup.exe 10, focus-space.deb 3" /></head>')
    uploaded.clear()
    const none = await get('/conoce')
    expect(await none.text()).not.toContain('focus-space-downloads')
    expect(none.headers.get('etag')).not.toBe(res.headers.get('etag'))
  })

  it('shows the page about Windows\' warning before its installer, with what there is to download', async () => {
    const paged: Files = async (path) => (path === '/conoce/descargar.html' ? new Response('<head></head>before', { headers: { etag: 'W/"v1"' } }) : files(path))
    const withPage = createApp({ store, files: paged, downloads })
    const res = await withPage(new Request('http://focus.example/descargar/windows'))
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-cache')
    expect(await res.text()).toBe('<head><meta name="focus-space-downloads" content="focus-space-setup.exe 10" /></head>before')
    // The file's own address still downloads it: the page links there.
    expect(await (await withPage(new Request(`http://focus.example${EXE}`))).text()).toBe('0123456789')
    // A build without the page keeps the short address working.
    expect((await get('/descargar/windows')).headers.get('location')).toBe(EXE)
  })

  it('leaves the app as it was', async () => {
    expect(await (await get('/')).text()).toBe('<head></head>/index.html')
  })

  it('is off without a folder: the address is the app, as before', async () => {
    const plain = createApp({ store, files })
    expect(await (await plain(new Request(`http://focus.example${EXE}`))).text()).toContain('/index.html')
  })
})

it('names stay the same: links out there point at them', () => {
  expect(INSTALLERS).toEqual(['focus-space-setup.exe', 'focus-space.AppImage', 'focus-space.deb'])
})
