import { sessionEnded } from '@/features/auth/api'

/** Why the server won't keep something: it weighs too much, or there is no room left, in the account or for everyone. */
export type Refused = 'size' | 'account-full' | 'full'

/** Room may be made meanwhile, but not from one moment to the next: until then the same thing is not sent again. */
const AGAIN_MS = 10 * 60_000
const refusals = new Map<string, { why: Refused; what: string; at: number }>()

/** Why `key` was refused, if it was not long ago and it is still the same (`what`: its version). */
export function refusedLately(key: string, what = ''): Refused | null {
  const last = refusals.get(key)
  return last && last.what === what && Date.now() - last.at < AGAIN_MS ? last.why : null
}

/** Reads a refusal from the answer, and remembers it; null if it is not one. */
export async function refusal(res: Response, key: string, what = ''): Promise<Refused | null> {
  // 400: a kind of image this browser could not turn into one the server keeps.
  if (![400, 413, 507].includes(res.status)) return null
  const body = (await res.json().catch(() => null)) as { error?: string } | null
  const why = res.status !== 507 ? 'size' : body?.error === 'account-full' ? 'account-full' : 'full'
  refusals.set(key, { why, what, at: Date.now() })
  return why
}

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
