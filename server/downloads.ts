import { stat } from 'node:fs/promises'
import { join } from 'node:path'

/** Where the desktop app's installers are, for the browser. */
export const DOWNLOADS_PATH = '/descargar'
/** Tells the landing which installers there are and how big: "focus-space-setup.exe 28032028, focus-space.deb …". */
export const DOWNLOADS_META = 'focus-space-downloads'
/** What Windows will warn about and how to go on, before the installer: a page of the landing (landing/descargar.html). */
export const WINDOWS_PAGE = `${DOWNLOADS_PATH}/windows`

/** The installers, under names that stay the same from one version to the next, so links to them never break. */
export const INSTALLERS = ['focus-space-setup.exe', 'focus-space.AppImage', 'focus-space.deb'] as const
export type Installer = (typeof INSTALLERS)[number]

/** `slice` as Blob's: the end is not included. */
export type Download = { body: Blob; size: number; modified: number }
/** An installer, or null when it has not been uploaded. */
export type Downloads = (name: Installer) => Promise<Download | null>

/** The installers in a folder. Read from the disk each time: a new version shows without restarting the server. */
export function downloadsFrom(dir: string): Downloads {
  return async (name) => {
    const full = join(dir, name)
    const info = await stat(full).catch(() => null)
    return info?.isFile() ? { body: Bun.file(full), size: info.size, modified: info.mtimeMs } : null
  }
}

/** What there is to download, for DOWNLOADS_META; empty when there is nothing. */
export async function listDownloads(downloads: Downloads): Promise<string> {
  const found = await Promise.all(INSTALLERS.map(async (name) => [name, await downloads(name)] as const))
  return found.flatMap(([name, file]) => (file ? [`${name} ${file.size}`] : [])).join(', ')
}

/** The bytes a Range header asks for, null for the whole file, or 'none' when they are not in it. */
function rangeOf(header: string | null, size: number): { from: number; to: number } | null | 'none' {
  const [, first, last] = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? '') ?? []
  // Several ranges at once, or something that isn't one: the whole file is a valid answer.
  if (first === undefined || (first === '' && last === '')) return null
  const from = first === '' ? Math.max(0, size - Number(last)) : Number(first)
  const to = first === '' || last === '' ? size - 1 : Math.min(size - 1, Number(last))
  return from <= to ? { from, to } : 'none'
}

/**
 * GET /descargar/<installer>, or null when the path is something else. A download cut half way goes on from where it
 * was (Range), unless a new version came out meanwhile (If-Range).
 */
export async function download(req: Request, path: string, downloads: Downloads): Promise<Response | null> {
  if (path !== DOWNLOADS_PATH && !path.startsWith(`${DOWNLOADS_PATH}/`)) return null
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } })
  const asked = path.slice(DOWNLOADS_PATH.length + 1)
  // An address to say out loud; the rest of the section says what there is for each system. Windows' is a page of
  // the landing (WINDOWS_PAGE, server/app.ts answers it first); in a build without that page, the installer itself.
  if (asked === 'windows') return new Response(null, { status: 302, headers: { location: `${DOWNLOADS_PATH}/${INSTALLERS[0]}`, 'cache-control': 'no-cache' } })
  if (asked === '' || asked === 'linux') return new Response(null, { status: 302, headers: { location: '/conoce#desktop', 'cache-control': 'no-cache' } })

  const name = INSTALLERS.find((x) => x === asked)
  const file = name ? await downloads(name) : null
  if (!name || !file) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-cache' } })

  // By size and date, not by content like the app's own files: reading 175 MB to answer a HEAD would be too much.
  const etag = `"${file.size.toString(36)}-${Math.trunc(file.modified).toString(36)}"`
  const headers = new Headers({
    'content-type': 'application/octet-stream',
    'content-disposition': `attachment; filename="${name}"`,
    // Already compressed inside. Said out loud so that the proxy does not compress it again, which loses the size (and
    // with it the browser's progress bar) and the ranges.
    'content-encoding': 'identity',
    'accept-ranges': 'bytes',
    'cache-control': 'no-cache',
    etag,
  })
  if (req.headers.get('if-none-match')?.split(',').some((tag) => tag.trim().replace(/^W\//, '') === etag)) return new Response(null, { status: 304, headers: { etag, 'cache-control': 'no-cache' } })

  const same = (req.headers.get('if-range') ?? etag) === etag
  const range = same ? rangeOf(req.headers.get('range'), file.size) : null
  if (range === 'none') return new Response(null, { status: 416, headers: { 'content-range': `bytes */${file.size}` } })
  const { from, to } = range ?? { from: 0, to: file.size - 1 }
  if (range) headers.set('content-range', `bytes ${from}-${to}/${file.size}`)
  headers.set('content-length', String(to - from + 1))
  return new Response(req.method === 'HEAD' ? null : range ? file.body.slice(from, to + 1) : file.body, { status: range ? 206 : 200, headers })
}
