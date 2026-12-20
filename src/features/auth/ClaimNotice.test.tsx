import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ClaimNotice from './ClaimNotice'
import type { Claim, ClaimStatus } from './useClaim'

const claimOf = (status: ClaimStatus, answer: Claim['answer'] = vi.fn(async () => {})): Claim => ({ status, answer })

describe('ClaimNotice', () => {
  it('stays hidden unless there is something to decide', () => {
    for (const status of ['checking', 'clear'] as const) {
      const { unmount } = render(<ClaimNotice claim={claimOf(status)} />)
      expect(screen.queryByRole('alertdialog')).toBeNull()
      unmount()
    }
  })

  it('passes the owner’s answer on', async () => {
    const answer = vi.fn(async () => {})
    render(<ClaimNotice claim={claimOf('pending', answer)} />)
    fireEvent.click(screen.getByRole('button', { name: /descartar/i }))
    await waitFor(() => expect(answer).toHaveBeenCalledWith(true))
    fireEvent.click(screen.getByRole('button', { name: /conservar/i }))
    await waitFor(() => expect(answer).toHaveBeenCalledWith(false))
  })

  it('keeps asking when the answer could not be sent', async () => {
    const answer = vi.fn(async () => {
      throw new Error('offline')
    })
    render(<ClaimNotice claim={claimOf('pending', answer)} />)
    fireEvent.click(screen.getByRole('button', { name: /descartar/i }))
    await waitFor(() => expect(screen.getByRole('button', { name: /descartar/i })).not.toBeDisabled())
    expect(screen.getByRole('alertdialog')).toBeTruthy()
  })
})
