import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Task } from '@/features/tasks/types'
import TaskDetail from './TaskDetail'

const task: Task = { id: 't', text: 'Portada', done: false, active: false, createdAt: '2026-12-22T00:00:00.000Z', description: 'antes' }
const actions = () => ({ toggle: vi.fn(), edit: vi.fn(), describe: vi.fn().mockResolvedValue(undefined), setActive: vi.fn() })
const title = () => screen.getByRole('textbox', { name: /título/i }) as HTMLTextAreaElement

it('takes in what another device wrote while the page is open, and never writes the old text back', async () => {
  const fns = actions()
  const view = render(<TaskDetail task={task} index={0} {...fns} />)
  await screen.findByText('antes', {}, { timeout: 5000 }) // the editor is loaded on demand
  view.rerender(<TaskDetail task={{ ...task, text: 'Portada nueva', description: 'desde el móvil' }} index={0} {...fns} />)
  expect(title().value).toBe('Portada nueva')
  await waitFor(() => expect(screen.getByText('desde el móvil')).toBeInTheDocument(), { timeout: 5000 })
  fireEvent.focus(title())
  fireEvent.blur(title())
  expect(fns.edit).not.toHaveBeenCalled()
})

it('keeps what is being typed here', () => {
  const view = render(<TaskDetail task={task} index={0} {...actions()} />)
  fireEvent.change(title(), { target: { value: 'Escribiendo' } })
  view.rerender(<TaskDetail task={{ ...task, text: 'Otra' }} index={0} {...actions()} />)
  expect(title().value).toBe('Escribiendo')
})
