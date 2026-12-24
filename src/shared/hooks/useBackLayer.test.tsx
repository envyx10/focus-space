import { act, render } from '@testing-library/react'
import { StrictMode, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useBackLayer } from './useBackLayer'

const settled = () => act(() => new Promise<void>((r) => setTimeout(r, 30)))

function Layer({ onClose, refuse = false }: { onClose: () => void; refuse?: boolean }) {
  const [open, setOpen] = useState(true)
  useBackLayer(open, () => {
    onClose()
    if (!refuse) setOpen(false)
  })
  return open ? <button onClick={() => setOpen(false)}>cerrar</button> : null
}

describe('useBackLayer', () => {
  it('Back closes the top layer first, one at a time', async () => {
    const a = vi.fn()
    const b = vi.fn()
    const before = history.length
    render(
      <StrictMode>
        <Layer onClose={a} />
        <Layer onClose={b} />
      </StrictMode>,
    )
    await settled()
    // one entry each, also when StrictMode mounts them twice
    expect(history.length).toBe(before + 2)
    history.back()
    await settled()
    expect([a.mock.calls.length, b.mock.calls.length]).toEqual([0, 1])
    history.back()
    await settled()
    expect([a.mock.calls.length, b.mock.calls.length]).toEqual([1, 1])
  })

  it('a layer closed by its own button gives its entry back and is not closed twice', async () => {
    const onClose = vi.fn()
    const { getByText } = render(<Layer onClose={onClose} />)
    await settled()
    expect(history.state).toEqual({ layer: 1 })
    await act(async () => getByText('cerrar').click())
    await settled()
    expect(history.state).not.toEqual({ layer: 1 })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('a step back that is not over one of its entries closes nothing, and Forward onto a closed layer\'s entry is undone', async () => {
    const onClose = vi.fn()
    render(<Layer onClose={onClose} />)
    await settled()
    // somebody else's entry on top (the sign-in page), then closed with a step back
    history.pushState({ login: true }, '')
    history.back()
    await settled()
    expect(onClose).not.toHaveBeenCalled()
    expect(history.state).toEqual({ layer: 1 })
    history.back()
    await settled()
    expect(onClose).toHaveBeenCalledOnce()
    history.forward()
    await settled()
    expect(history.state).not.toEqual({ layer: 1 })
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('a layer that refuses to close keeps an entry, so the next Back asks again', async () => {
    const onClose = vi.fn()
    render(<Layer onClose={onClose} refuse />)
    await settled()
    history.back()
    await settled()
    expect(onClose).toHaveBeenCalledOnce()
    expect(history.state).toEqual({ layer: 1 })
    history.back()
    await settled()
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
