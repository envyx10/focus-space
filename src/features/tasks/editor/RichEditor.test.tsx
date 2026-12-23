import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Editor } from '@tiptap/react'
import { describe, expect, it, vi } from 'vitest'
import RichEditor from './RichEditor'

const setup = (value: string) => {
  const onChange = vi.fn()
  render(<RichEditor value={value} onChange={onChange} label="Descripción" placeholder="Escribe" />)
  const box = screen.getByRole('textbox', { name: 'Descripción' }) as HTMLElement & { editor: Editor }
  return { editor: box.editor, box, onChange }
}

describe('RichEditor', () => {
  it('shows Markdown formatted and gives back the same Markdown', () => {
    const md = '## Pasos\n\n- [x] Reproducir\n- [ ] Desplegar\n\n**Ojo:** columna a `null`.\n\n> nota\n\n![captura](fs-img:abc)'
    const { editor } = setup(md)
    expect(screen.getByRole('heading', { name: 'Pasos' }).tagName).toBe('H2')
    expect(screen.getByText('Ojo:').tagName).toBe('STRONG')
    expect(screen.getAllByRole('checkbox')).toHaveLength(2)
    const out = editor.getMarkdown()
    for (const piece of ['## Pasos', '- [x] Reproducir', '- [ ] Desplegar', '**Ojo:**', '`null`', '> nota', '![captura](fs-img:abc)']) expect(out).toContain(piece)
  })

  it('reports every change as Markdown', () => {
    const { editor, onChange } = setup('hola')
    act(() => void editor.chain().focus('end').toggleBold().insertContent(' mundo').run())
    expect(onChange).toHaveBeenLastCalledWith('hola **mundo**')
  })

  it('"/" on an empty line opens the block menu, filters it, and Enter turns the line into the block', async () => {
    const { editor, box } = setup('')
    act(() => void editor.chain().focus().insertContent('/tít').run())
    // TipTap moves the focus a frame later; the keys must reach the editor, not <body>.
    act(() => box.focus())
    const menu = screen.getByRole('listbox', { name: 'Bloques' })
    expect(menu).toHaveTextContent('Título 1')
    expect(menu).not.toHaveTextContent('Cita')
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(editor.isActive('heading', { level: 2 })).toBe(true)
    // The "/tít" typed to pick it is gone.
    expect(editor.getText().trim()).toBe('')
  })

  it('the block menu finds a block typed without its accent ("/cod" for "Código")', () => {
    const { editor, box } = setup('')
    act(() => void editor.chain().focus().insertContent('/cod').run())
    act(() => box.focus())
    const menu = screen.getByRole('listbox', { name: 'Bloques' })
    expect(menu).toHaveTextContent('Código')
    expect(menu).not.toHaveTextContent('Cita')
  })

  it('Escape closes the block menu and leaves the text', async () => {
    const { editor, box } = setup('')
    act(() => void editor.chain().focus().insertContent('/x').run())
    act(() => box.focus())
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(editor.getText()).toBe('/x')
  })

  it('keeps an imported table through an edit', () => {
    const { editor, onChange } = setup('antes\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\ndespués')
    act(() => void editor.chain().focus('end').insertContent('!').run())
    const out = onChange.mock.lastCall![0] as string
    expect(out).toMatch(/\|\s*a\s*\|\s*b\s*\|/)
    expect(out).toMatch(/\|\s*1\s*\|\s*2\s*\|/)
    expect(out).toContain('después!')
  })

  it.each(['![captura](fs-img:abc)', '![captura](fs-img:abc)\n\ntexto'])('opening on a picture (%s), what is typed does not replace it', (md) => {
    const { editor, onChange } = setup(md)
    expect(onChange).not.toHaveBeenCalled()
    act(() => void editor.view.dispatch(editor.state.tr.insertText('hola')))
    expect(onChange.mock.lastCall![0]).toContain('![captura](fs-img:abc)')
    expect(onChange.mock.lastCall![0]).toMatch(/hola$/)
  })

  it('focusing a text that ends in a list is not writing in it', () => {
    const { editor, onChange } = setup('antes\n\n- uno\n- dos')
    act(() => void editor.commands.focus('end'))
    expect(onChange).not.toHaveBeenCalled()
    act(() => void editor.chain().focus('end').insertContent('más').run())
    expect(onChange).toHaveBeenCalled()
  })
})
