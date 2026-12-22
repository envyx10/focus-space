import { sessionEnded } from '@/features/auth/api'

/** Why the server won't keep something: it weighs too much, or there is no room left for it. Trying again won't help. */
export type Refused = 'size' | 'full'

/** Above the server's MEDIA_MAX: not worth sending. */
const MAX_BYTES = 10 * 1024 * 1024
/** Long enough for the largest on a slow line; one that hangs must not hold up the next. */
const TIMEOUT_MS = 120_000

export const mediaUrl = (kind: 'image' | 'board', id: string): string => `/api/account/media/${kind}/${encodeURIComponent(id)}`

/** A request about the account's images and boards (server/app.ts): with a body, it stores it over version `rev`. */
export async function sendMedia(owner: string, url: string, body?: Blob, rev = 0): Promise<Response> {
  if (body && body.size > MAX_BYTES) return new Response(null, { status: 413 })
  const headers = { 'x-account': owner, ...(body && { 'content-type': 'application/octet-stream', 'x-rev': String(rev) }) }
  const res = await fetch(url, { method: body ? 'PUT' : 'GET', body, headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
  // The session ended, or it is someone else's. A 409 about a board's version is not that.
  if (res.status === 401 || (res.status === 409 && ((await res.clone().json().catch(() => null)) as { error?: string } | null)?.error === 'account')) {
    sessionEnded()
    throw new Error('signed out')
  }
  return res
}
