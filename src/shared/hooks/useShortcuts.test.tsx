import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { useShortcuts, type ShortcutHandlers } from './useShortcuts'

const fns = (): ShortcutHandlers => ({ toggleTimer: vi.fn(), newTask: vi.fn(), board: vi.fn(), mute: vi.fn(), calm: vi.fn(), immersive: vi.fn(), settings: vi.fn(), escape: vi.fn() })

function Host({ h, letters }: { h: ShortcutHandlers; letters?: boolean }) {
  useShortcuts(h, letters)
  return (
    <div>
      <input aria-label="campo" />
      <button>botón</button>
      <input type="checkbox" aria-label="interruptor" />
      <input type="color" aria-label="color" />
    </div>
  )
}

describe('useShortcuts', () => {
  it('stays off while a modal that owns the keyboard is open (data-block-shortcuts)', async () => {
    const h = fns()
    const { getByText } = render(
      <>
        <Host h={h} />
        <div data-block-shortcuts />
      </>,
    )
    await userEvent.click(getByText('botón'))
    await userEvent.keyboard('mf?{Escape}')
    expect(h.mute).not.toHaveBeenCalled()
    expect(h.immersive).not.toHaveBeenCalled()
    expect(h.settings).not.toHaveBeenCalled()
    expect(h.escape).not.toHaveBeenCalled()
  })

  it('fires on the page, but never while typing', async () => {
    const h = fns()
    const { getByLabelText } = render(<Host h={h} />)
    await userEvent.keyboard('m')
    expect(h.mute).toHaveBeenCalledTimes(1)
    await userEvent.click(getByLabelText('campo'))
    await userEvent.keyboard('mncf')
    expect(h.mute).toHaveBeenCalledTimes(1)
    expect(h.toggleTimer).not.toHaveBeenCalled()
  })

  it('D opens the whiteboard, but not while typing', async () => {
    const h = fns()
    const { getByLabelText } = render(<Host h={h} />)
    await userEvent.keyboard('d')
    await userEvent.click(getByLabelText('campo'))
    await userEvent.keyboard('d')
    expect(h.board).toHaveBeenCalledTimes(1)
  })

  it('keeps working after a switch was clicked, and Space only toggles the switch', async () => {
    const h = fns()
    const { getByLabelText } = render(<Host h={h} />)
    await userEvent.click(getByLabelText('interruptor'))
    await userEvent.keyboard('m')
    expect(h.mute).toHaveBeenCalledTimes(1)
    await userEvent.keyboard(' ')
    expect(h.toggleTimer).not.toHaveBeenCalled()
    // the click checked it and the Space unchecked it
    expect(getByLabelText('interruptor')).not.toBeChecked()
  })

  it('keeps working after the colour picker was used', async () => {
    const h = fns()
    const { getByLabelText } = render(<Host h={h} />)
    getByLabelText('color').focus()
    await userEvent.keyboard('m')
    expect(h.mute).toHaveBeenCalledTimes(1)
  })

  it('Space toggles the timer on the page but leaves a focused button alone', async () => {
    const h = fns()
    const { getByRole } = render(<Host h={h} />)
    await userEvent.keyboard(' ')
    expect(h.toggleTimer).toHaveBeenCalledTimes(1)
    getByRole('button').focus()
    await userEvent.keyboard(' ')
    expect(h.toggleTimer).toHaveBeenCalledTimes(1)
  })

  it('ignores keys pressed with a modifier', async () => {
    const h = fns()
    render(<Host h={h} />)
    await userEvent.keyboard('{Control>}n{/Control}')
    expect(h.newTask).not.toHaveBeenCalled()
  })

  it('with single keys off, only Space and Escape are left', async () => {
    const h = fns()
    render(<Host h={h} letters={false} />)
    await userEvent.keyboard('mcfnd? {Escape}')
    for (const off of [h.mute, h.calm, h.immersive, h.newTask, h.board, h.settings]) expect(off).not.toHaveBeenCalled()
    expect(h.toggleTimer).toHaveBeenCalledOnce()
    expect(h.escape).toHaveBeenCalledOnce()
  })
})
