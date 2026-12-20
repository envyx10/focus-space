import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import AccountMenu from './AccountMenu'
import { AuthError } from './api'
import type { Session } from './useSession'

const session: Session = {
  user: null,
  available: true,
  providers: ['google', 'github'],
  returnError: null,
  ready: true,
  signIn: vi.fn(async () => {}),
  signUp: vi.fn(async () => {}),
  signInWithProvider: vi.fn(async () => {}),
  signOut: vi.fn(async () => {}),
}

async function open(props = session) {
  render(<AccountMenu session={props} />)
  await userEvent.click(screen.getByRole('button', { name: /entrar|cuenta/i }))
}

const fill = async (email: string, password: string) => {
  await userEvent.type(screen.getByPlaceholderText(/email/i), email)
  await userEvent.type(screen.getByPlaceholderText(/contraseña/i), `${password}{Enter}`)
}

describe('AccountMenu', () => {
  it('without accounts shows local-only and no sign-in form', async () => {
    await open({ ...session, available: false })
    expect(screen.getByText(/solo local/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /google/i })).not.toBeInTheDocument()
    expect(screen.queryByPlaceholderText(/email/i)).not.toBeInTheDocument()
  })

  it('shows email, password and only the providers the server has keys for', async () => {
    await open({ ...session, providers: ['github'] })
    expect(screen.getByPlaceholderText(/email/i)).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/contraseña/i)).toHaveAttribute('type', 'password')
    expect(screen.getByRole('button', { name: /github/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /google/i })).not.toBeInTheDocument()
  })

  it('signs in with email and password', async () => {
    const signIn = vi.fn(async () => {})
    await open({ ...session, signIn })
    await fill('ana@example.com', 'correct horse')
    expect(signIn).toHaveBeenCalledWith('ana@example.com', 'correct horse')
  })

  it('creates an account after switching to sign-up, and asks for 8 characters first', async () => {
    const signUp = vi.fn(async () => {})
    await open({ ...session, signUp })
    await userEvent.click(screen.getByRole('button', { name: /no tienes cuenta/i }))
    expect(screen.getByPlaceholderText(/contraseña/i)).toHaveAttribute('autocomplete', 'new-password')
    await fill('ana@example.com', 'short')
    expect(signUp).not.toHaveBeenCalled()
    expect(screen.getByText(/al menos 8 caracteres/i)).toBeInTheDocument()
    await userEvent.type(screen.getByPlaceholderText(/contraseña/i), ' enough{Enter}')
    expect(signUp).toHaveBeenCalledWith('ana@example.com', 'short enough')
  })

  it('says why the server refused', async () => {
    const signIn = vi.fn(async () => {
      throw new AuthError('INVALID_EMAIL_OR_PASSWORD')
    })
    await open({ ...session, signIn })
    await fill('ana@example.com', 'wrong password')
    expect(await screen.findByText(/email o contraseña incorrectos/i)).toBeInTheDocument()
  })

  it('rejects an invalid email without calling the server', async () => {
    const signIn = vi.fn(async () => {})
    await open({ ...session, signIn })
    await fill('nope', 'correct horse')
    expect(signIn).not.toHaveBeenCalled()
  })

  it('opens by itself with the reason when a provider sign-in came back refused', () => {
    render(<AccountMenu session={{ ...session, returnError: 'account_not_linked' }} />)
    expect(screen.getByText(/ya tiene una cuenta con contraseña/i)).toBeInTheDocument()
  })

  it('signed in: shows the email and a sign-out button', async () => {
    const signOut = vi.fn(async () => {})
    await open({ ...session, user: { email: 'ana@example.com' }, signOut })
    expect(screen.getByText('ana@example.com')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /cerrar sesión/i }))
    expect(signOut).toHaveBeenCalled()
  })
})
