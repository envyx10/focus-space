import { act, fireEvent, render, screen, within } from '@testing-library/react'
import type { Editor } from '@tiptap/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { closeBoard, openBoard, openPage } from '@/features/board/board'
import type { Task } from '@/features/tasks/types'
import TasksPanel from './TasksPanel'
// Loaded up front so the view's lazy import resolves at once instead of racing the test timeouts.
import '@/features/tasks/editor/RichEditor'

const noop = async () => {}
const task = (id: string, text: string, extra: Partial<Task> = {}): Task => ({ id, text, done: false, active: false, createdAt: '2026-10-30T09:00:00.000Z', ...extra })
const base = { add: noop, toggle: noop, edit: noop, remove: noop, setActive: noop }
// jsdom can't type into a contenteditable the way a browser does, so the tests write through TipTap's own API.
const descEditor = async () => ((await screen.findByLabelText('Descripción de la tarea')) as HTMLElement & { editor: Editor }).editor

describe('tasks full screen', () => {
  it('opens from the panel with the description formatted and editable in place, and closes with Esc', async () => {
    render(<TasksPanel tasks={[task('1', 'Uno', { description: 'notas **de** uno' })]} synced describe={noop} {...base} />)
    await userEvent.click(screen.getByRole('button', { name: /Pantalla completa/ }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect((await screen.findByText('de')).tagName).toBe('STRONG')
    // No edit/view switch any more: the formatted text is the editor.
    expect(screen.getByLabelText('Descripción de la tarea')).toHaveAttribute('contenteditable', 'true')
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('saves the description when you leave the field', async () => {
    const describe = vi.fn(noop)
    render(<TasksPanel tasks={[task('1', 'Uno')]} synced describe={describe} {...base} />)
    await userEvent.click(screen.getByRole('button', { name: /Pantalla completa/ }))
    const editor = await descEditor()
    // TipTap moves the focus a frame later: without it here already, the click below could come first and leave nothing.
    act(() => editor.view.dom.focus())
    act(() => void editor.commands.insertContent('hola'))
    await userEvent.click(screen.getByRole('button', { name: 'Marcar como hecha' }))
    expect(describe).toHaveBeenCalledWith('1', 'hola')
  })

  it('takes the picture of its whiteboard after what is already written, and saves it', async () => {
    const describe = vi.fn(noop)
    render(<TasksPanel tasks={[task('1', 'Uno', { description: 'antes' })]} synced describe={describe} {...base} />)
    await userEvent.click(screen.getByRole('button', { name: /Pantalla completa/ }))
    await descEditor()
    let fits: boolean | undefined
    act(() => void (fits = openPage('1')?.('![Pizarra](https://example.com/p.png)')))
    expect(fits).toBe(true)
    expect(await screen.findByRole('img', { name: 'Pizarra' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(describe).toHaveBeenCalledWith('1', 'antes\n\n![Pizarra](https://example.com/p.png)')
    expect(openPage('1')).toBeUndefined()
  })

  it('leaving the browser fullscreen closes the view, but not under an open whiteboard', async () => {
    let full: Element | null = null
    const fullscreen = (el: Element | null) => {
      full = el
      act(() => void document.dispatchEvent(new Event('fullscreenchange')))
    }
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => full })
    render(<TasksPanel tasks={[task('1', 'Uno')]} synced describe={noop} {...base} />)
    await userEvent.click(screen.getByRole('button', { name: /Pantalla completa/ }))
    fullscreen(document.body)
    openBoard('1')
    fullscreen(null)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    closeBoard()
    fullscreen(document.body)
    fullscreen(null)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    Reflect.deleteProperty(document, 'fullscreenElement')
  })

  it('imports a .md file after what is already written, and refuses other files', async () => {
    const describe = vi.fn(noop)
    render(<TasksPanel tasks={[task('1', 'Uno', { description: 'antes' })]} synced describe={describe} {...base} />)
    await userEvent.click(screen.getByRole('button', { name: /Pantalla completa/ }))
    const picker = screen.getByRole('article').querySelector<HTMLInputElement>('input[type=file]')!
    await userEvent.upload(picker, new File(['## Nuevo\r\ntexto'], 'notas.md', { type: 'text/markdown' }))
    expect((await screen.findByRole('heading', { name: 'Nuevo' })).tagName).toBe('H2')
    expect((await descEditor()).getMarkdown()).toMatch(/^antes\n\n## Nuevo\n\n?texto/)
    fireEvent.drop(screen.getByRole('article'), { dataTransfer: { files: [new File(['x'], 'foto.png')], types: ['Files'] } })
    expect(await screen.findByText('Solo archivos .md, .markdown o .txt')).toBeInTheDocument()
  })

  it('sets a priority, shows it in both lists and sorts by it', async () => {
    const prioritize = vi.fn(noop)
    const sortByPriority = vi.fn(noop)
    const tasks = [task('1', 'Uno'), task('2', 'Dos', { priority: 'high' })]
    render(<TasksPanel tasks={tasks} synced describe={noop} prioritize={prioritize} sortByPriority={sortByPriority} {...base} />)
    // the panel row carries the tag, and the sort button shows up once a pending task has a priority
    expect(screen.getByTitle('Prioridad Alta')).toHaveTextContent('Alta')
    await userEvent.click(screen.getByRole('button', { name: 'Ordenar por prioridad' }))
    expect(sortByPriority).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByRole('button', { name: /Pantalla completa/ }))
    const group = screen.getByRole('group', { name: 'Prioridad' })
    await userEvent.click(within(group).getByRole('button', { name: 'Media' }))
    expect(prioritize).toHaveBeenCalledWith('1', 'medium')
    await userEvent.click(within(group).getByRole('button', { name: 'Sin prioridad' }))
    expect(prioritize).toHaveBeenLastCalledWith('1', null)
  })

  it('folds the list away, and remembers it', async () => {
    const { unmount } = render(<TasksPanel tasks={[task('1', 'Uno')]} synced describe={noop} {...base} />)
    await userEvent.click(screen.getByRole('button', { name: /Pantalla completa/ }))
    const view = screen.getByRole('dialog')
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar lista' }))
    expect(view).toHaveAttribute('data-list', 'closed')
    expect(screen.queryByRole('list', { name: /tareas/i })).not.toBeInTheDocument()
    unmount()
    render(<TasksPanel tasks={[task('1', 'Uno')]} synced describe={noop} {...base} />)
    await userEvent.click(screen.getByRole('button', { name: /Pantalla completa/ }))
    expect(screen.getByRole('button', { name: 'Mostrar lista' })).toBeInTheDocument()
  })

  it('has no full-screen button without a describe handler', () => {
    render(<TasksPanel tasks={[]} synced {...base} />)
    expect(screen.queryByRole('button', { name: /Pantalla completa/ })).not.toBeInTheDocument()
  })
})
