import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { boardOpen, closeBoard, openBoard } from '@/features/board/board'
import { PREFS_KEY } from '@/features/prefs/prefs'
import { useSceneCovered } from '@/features/visual/cover'
import App from './App'
import { renderHook } from '@testing-library/react'

// The whiteboard's own code fails to download, as in a tab older than the last deploy.
vi.mock('@/features/board/BoardCanvas', () => {
  throw new Error('404')
})

describe('App', () => {
  it('renders the five grid regions', () => {
    const { container } = render(<App />)
    for (const region of ['header', 'tasks', 'focus', 'mixer', 'lofi']) {
      expect(container.querySelector(`[data-region="${region}"]`)).toBeInTheDocument()
    }
  })

  it('the desktop grid has no phone tab bar (phones get their own shell, app/mobile)', () => {
    const { container } = render(<App />)
    expect(container.querySelector('.app')).toBeInTheDocument()
    expect(container.querySelector('.m-app')).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Paneles' })).not.toBeInTheDocument()
  })

  it('with the breathing invite turned off, the clock panel still shows the task line', () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 1, breakGame: false }))
    render(<App />)
    expect(screen.getByText('Sin tarea activa')).toBeInTheDocument()
  })

  it('a whiteboard that cannot be downloaded says so, and the app stays', async () => {
    localStorage.setItem('focus-space:tasks:v1', JSON.stringify([{ id: 't1', text: 'Uno', done: false, active: false, createdAt: '2026-12-22T00:00:00.000Z' }]))
    const { container } = render(<App />)
    await screen.findByText('Uno')
    act(() => openBoard('t1'))
    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido abrir la pizarra')
    expect(container.querySelector('[data-region="focus"]')).toBeInTheDocument()
    act(() => closeBoard())
  })

  it('the whiteboard covers the app: what moves under it rests until it closes', async () => {
    localStorage.setItem('focus-space:tasks:v1', JSON.stringify([{ id: 't1', text: 'Uno', done: false, active: false, createdAt: '2026-12-22T00:00:00.000Z' }]))
    const covered = renderHook(() => useSceneCovered())
    render(<App />)
    await screen.findByText('Uno')
    expect(covered.result.current).toBe(false)
    act(() => openBoard('t1'))
    expect(covered.result.current).toBe(true)
    act(() => closeBoard())
    expect(covered.result.current).toBe(false)
  })

  it('closes the whiteboard of a task that no longer exists', async () => {
    localStorage.setItem('focus-space:tasks:v1', JSON.stringify([{ id: 't1', text: 'Uno', done: false, active: false, createdAt: '2026-12-22T00:00:00.000Z' }]))
    render(<App />)
    await screen.findByText('Uno')
    act(() => openBoard('deleted-elsewhere'))
    await waitFor(() => expect(boardOpen()).toBe(false))
  })

  it('with the tasks open full screen, "?" opens nothing behind them', async () => {
    localStorage.setItem('focus-space:tasks:v1', JSON.stringify([{ id: 't1', text: 'Uno', done: false, active: false, createdAt: '2026-12-22T00:00:00.000Z' }]))
    render(<App />)
    const row = await screen.findByRole('button', { name: /^Uno/ })
    // A seasonal notice, when its dates come, holds the keyboard until it is answered.
    screen.queryByRole('button', { name: 'Entendido' })?.click()
    await waitFor(() => expect(document.querySelector('[data-block-shortcuts]')).toBeNull())
    fireEvent.keyDown(document.body, { key: '?' })
    expect(await screen.findByRole('button', { name: 'Cerrar ajustes' })).toBeInTheDocument()
    fireEvent.keyDown(document.body, { key: '?' })
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Cerrar ajustes' })).not.toBeInTheDocument())
    fireEvent.click(row)
    const view = await screen.findByRole('dialog', { name: 'Tareas · pantalla completa' })
    fireEvent.keyDown(view, { key: '?' })
    expect(screen.queryByRole('button', { name: 'Cerrar ajustes' })).not.toBeInTheDocument()
  })
})
