import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import AccountDialog from './AccountDialog'
import type { Session } from './useSession'

afterEach(() => vi.unstubAllGlobals())

const setup = (providers: string[], changed = 200) => {
  const asked: { url: string; body: unknown }[] = []
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    asked.push({ url, body: init?.body && JSON.parse(String(init.body)) })
    if (url.endsWith('list-accounts')) return new Response(JSON.stringify(providers.map((providerId) => ({ providerId }))))
    return new Response(changed === 200 ? '{}' : '{"code":"INVALID_PASSWORD"}', { status: changed })
  })
  const session = { user: { email: 'ana@example.test' }, signOutEverywhere: vi.fn(), deleteAccount: vi.fn(async () => {}) } as unknown as Session
  render(<AccountDialog session={session} onClose={vi.fn()} />)
  return { asked, session }
}

it('deletes the account only once its own address is typed', async () => {
  const { session } = setup(['google'])
  const button = screen.getByRole('button', { name: 'Borrar para siempre' })
  expect(button).toBeDisabled()
  await userEvent.type(screen.getByLabelText(/escribe tu email/i), 'otra@example.test')
  expect(button).toBeDisabled()
  await userEvent.clear(screen.getByLabelText(/escribe tu email/i))
  await userEvent.type(screen.getByLabelText(/escribe tu email/i), 'Ana@example.test')
  await userEvent.click(button)
  expect(session.deleteAccount).toHaveBeenCalledWith('Ana@example.test')
})

it('offers a new password only to an account that has one', async () => {
  setup(['google'])
  await waitFor(() => expect(screen.getByRole('link', { name: 'Descargar mis datos' })).toHaveAttribute('href', '/api/account/export'))
  expect(screen.queryByLabelText('Contraseña actual')).not.toBeInTheDocument()
})

it('changes the password and closes the other sessions', async () => {
  const { asked } = setup(['credential'])
  await userEvent.type(await screen.findByLabelText('Contraseña actual'), 'la de antes')
  await userEvent.type(screen.getByLabelText('Contraseña nueva'), 'la nueva 123')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }))
  expect(asked.at(-1)).toEqual({ url: '/api/auth/change-password', body: { currentPassword: 'la de antes', newPassword: 'la nueva 123', revokeOtherSessions: true } })
  expect(await screen.findByText(/contraseña cambiada/i)).toBeInTheDocument()
})

it('says so when the current password is wrong', async () => {
  setup(['credential'], 400)
  await userEvent.type(await screen.findByLabelText('Contraseña actual'), 'no es esta')
  await userEvent.type(screen.getByLabelText('Contraseña nueva'), 'la nueva 123')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }))
  expect(await screen.findByText('La contraseña actual no es correcta.')).toBeInTheDocument()
})

it('leaves nothing behind it to reach, and gives the focus back', () => {
  const before = document.createElement('button')
  document.body.append(before)
  before.focus()
  setup(['google'])
  expect(before.inert).toBe(true)
  expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveFocus()
  cleanup()
  expect(before.inert).toBe(false)
  expect(before).toHaveFocus()
  before.remove()
})
