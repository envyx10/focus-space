import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TASKS_CHANGED_EVENT } from '@/features/tasks/data/serverRepo'
import ClaimNotice from './ClaimNotice'

/** A fake /api/account/claim: `pending` on GET, and every POST body recorded. */
function server(pending: boolean) {
  const posts: unknown[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        posts.push(JSON.parse(String(init.body)))
        return new Response('{"ok":true}')
      }
      return new Response(JSON.stringify({ pending }))
    }),
  )
  return posts
}

const show = (onDiscard = vi.fn()) =>
render(<ClaimNotice userId="u1" onDiscard={onDiscard} />)

afterEach(() => vi.unstubAllGlobals())

describe('ClaimNotice', () => {
  it('stays hidden when there is nothing to decide', async () => {
    server(false)
    show()
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('keeps the data', async () => {
    const posts = server(true)
    const onDiscard = vi.fn()
    show(onDiscard)
    fireEvent.click(await screen.findByRole('button', { name: /conservar/i }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(posts).toEqual([{ discard: false }])
    expect(onDiscard).not.toHaveBeenCalled()
  })

  it('discards the data, resets the settings and reloads the list', async () => {
    const posts = server(true)
    const onDiscard = vi.fn()
    const reloaded = vi.fn()
    addEventListener(TASKS_CHANGED_EVENT, reloaded)
    show(onDiscard)
    fireEvent.click(await screen.findByRole('button', { name: /descartar/i }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    removeEventListener(TASKS_CHANGED_EVENT, reloaded)
    expect(posts).toEqual([{ discard: true }])
    expect(onDiscard).toHaveBeenCalled()
    expect(reloaded).toHaveBeenCalled()
  })
})
