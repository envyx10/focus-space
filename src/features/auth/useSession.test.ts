import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

vi.mock('./flags', () => ({ SIGN_IN_ON: true }))
const { useSession } = await import('./useSession')

afterEach(() => vi.unstubAllGlobals())
const answer = (body: unknown) => new Response(JSON.stringify(body))

it('opened while the server is out of reach, it finds out who is signed in once it answers', async () => {
  let down = true
  vi.stubGlobal('fetch', async (url: string) => {
    if (down) throw new TypeError('offline')
    return answer(url.endsWith('config') ? { accounts: true, providers: ['google'] } : { user: { id: 'u1', email: 'ana@example.test' } })
  })
  const { result } = renderHook(() => useSession())
  await act(async () => {})
  expect(result.current).toMatchObject({ user: null, ready: false })
  down = false
  act(() => void dispatchEvent(new Event('online')))
  await waitFor(() => expect(result.current).toMatchObject({ user: { id: 'u1' }, available: true, ready: true }))
})

it('a slow answer from before signing in does not sign anyone out', async () => {
  let slow = (_: Response) => {}
  let signedIn = false
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.endsWith('config')) return answer({ accounts: true, providers: [] })
    if (url.endsWith('sign-in/email')) return (signedIn = true), answer({})
    return signedIn ? answer({ user: { id: 'u1', email: 'ana@example.test' } }) : new Promise<Response>((r) => (slow = r))
  })
  const { result } = renderHook(() => useSession())
  await waitFor(() => expect(result.current.available).toBe(true))
  await act(() => result.current.signIn('ana@example.test', 'x'))
  await act(async () => slow(answer(null)))
  expect(result.current.user).toMatchObject({ id: 'u1' })
})
