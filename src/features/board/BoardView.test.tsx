import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Task } from '@/features/tasks/types'
import { closeBoard, openBoard, registerPage, useOpenBoard } from './board'
import type { BoardHandle, BoardStatus } from './BoardCanvas'
import BoardView from './BoardView'

// Excalidraw needs a real canvas: the header is tested around a stand-in for it.
const canvas = vi.hoisted(() => ({ picture: vi.fn<() => Promise<string | null>>(), save: vi.fn<() => Promise<boolean>>(), busy: vi.fn<() => boolean>(), deselect: vi.fn<() => boolean>(), status: 'saved' as BoardStatus }))
vi.mock('./BoardCanvas', () => ({
  default: function Canvas({ handleRef, onStatus }: { handleRef: { current: BoardHandle | null }; onStatus: (s: BoardStatus) => void }) {
    useEffect(() => {
      handleRef.current = { picture: canvas.picture, save: canvas.save, busy: canvas.busy, deselect: canvas.deselect }
      onStatus(canvas.status)
    }, [handleRef, onStatus])
    return <div data-testid="canvas" />
  },
}))

const task: Task = { id: 't1', text: 'Portada', done: false, active: false, createdAt: '2026-12-22T00:00:00.000Z', description: 'Notas' }
const setup = async (over: Partial<Parameters<typeof BoardView>[0]> = {}) => {
  const fns = { describe: vi.fn().mockResolvedValue(undefined), onClose: vi.fn(), onMute: vi.fn(), onRadio: vi.fn() }
  render(<BoardView task={task} owner={null} clock="24:59" running muted={false} radio={false} {...fns} {...over} />)
  await screen.findByRole('dialog', { name: 'Pizarra de Portada' })
  return fns
}
const attach = () => screen.findByRole('button', { name: 'Añadir a la tarea' })

beforeEach(() => {
  canvas.status = 'saved'
  canvas.picture.mockReset().mockResolvedValue('fs-img:1')
  canvas.save.mockReset().mockResolvedValue(true)
  canvas.busy.mockReset().mockReturnValue(false)
  canvas.deselect.mockReset().mockReturnValue(false)
})

describe('whiteboard', () => {
  it('keeps the clock and the sound at hand while drawing', async () => {
    const f = await setup()
    expect(screen.getByRole('timer')).toHaveTextContent('24:59')
    await userEvent.click(screen.getByRole('button', { name: 'Sonido' }))
    await userEvent.click(screen.getByRole('button', { name: 'Reproducir la radio' }))
    await userEvent.click(screen.getByRole('button', { name: /cerrar/i }))
    expect([f.onMute, f.onRadio, f.onClose].map((x) => x.mock.calls.length)).toEqual([1, 1, 1])
  })

  it('adds its picture after what the description already says', async () => {
    const f = await setup()
    await screen.findByTestId('canvas')
    await userEvent.click(await attach())
    expect(f.describe).toHaveBeenCalledWith('t1', 'Notas\n\n![Pizarra](fs-img:1)')
    expect(screen.getByRole('status')).toHaveTextContent('Añadida a la descripción')
  })

  it('hands the picture to the open task page, whose draft would overwrite it otherwise', async () => {
    const append = vi.fn().mockReturnValue(true)
    const leave = registerPage('t1', append)
    const f = await setup()
    await screen.findByTestId('canvas')
    await userEvent.click(await attach())
    expect(append).toHaveBeenCalledWith('![Pizarra](fs-img:1)')
    expect(f.describe).not.toHaveBeenCalled()
    leave()
  })

  it('says so when there is nothing drawn, or no room', async () => {
    canvas.picture.mockResolvedValueOnce(null)
    const f = await setup({ task: { ...task, description: 'x'.repeat(20_000) } })
    await screen.findByTestId('canvas')
    await userEvent.click(await attach())
    expect(screen.getByRole('status')).toHaveTextContent('La pizarra está vacía')
    await userEvent.click(await attach())
    expect(screen.getByRole('status')).toHaveTextContent('No cabe')
    expect(f.describe).not.toHaveBeenCalled()
  })

  it('a board that could not be read shows an error, never an empty canvas to draw over it', async () => {
    canvas.status = 'failed'
    await setup()
    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido abrir')
    expect(screen.queryByTestId('canvas')).not.toBeInTheDocument()
    expect(await attach()).toBeDisabled()
  })

  it('warns before closing over a drawing the browser refused to store', async () => {
    canvas.save.mockResolvedValue(false)
    const f = await setup()
    await screen.findByTestId('canvas')
    const close = screen.getByRole('button', { name: /cerrar/i })
    await userEvent.click(close)
    expect(f.onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('perderás')
    await userEvent.click(close)
    expect(f.onClose).toHaveBeenCalledOnce()
  })

  it('Escape closes it, unless the canvas has something of its own to drop first', async () => {
    const f = await setup()
    await screen.findByTestId('canvas')
    canvas.busy.mockReturnValue(true)
    await userEvent.keyboard('{Escape}')
    expect(f.onClose).not.toHaveBeenCalled()
    canvas.busy.mockReturnValue(false)
    // a shape still selected: this Escape lets go of it, the next closes
    canvas.deselect.mockReturnValueOnce(true)
    await userEvent.keyboard('{Escape}')
    expect(f.onClose).not.toHaveBeenCalled()
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(f.onClose).toHaveBeenCalledOnce())
  })

  it('the browser\'s Back closes it and stays in the app', async () => {
    // The board of the test before is giving its history entry back, an asynchronous step: this one starts after it.
    if (history.state) await new Promise((r) => addEventListener('popstate', r, { once: true }))
    const f = await setup()
    await vi.waitFor(() => expect(history.state).toEqual({ layer: 1 }))
    history.back()
    await vi.waitFor(() => expect(f.onClose).toHaveBeenCalledOnce())
  })

  it('opens and closes from anywhere', () => {
    const Host = () => <p>{useOpenBoard() ?? 'cerrada'}</p>
    render(<Host />)
    act(() => openBoard('t1'))
    expect(screen.getByText('t1')).toBeInTheDocument()
    act(() => closeBoard())
    expect(screen.getByText('cerrada')).toBeInTheDocument()
  })
})
