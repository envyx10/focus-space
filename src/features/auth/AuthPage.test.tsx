import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AccountMenu from './AccountMenu'
import { AuthError } from './api'
import AuthPage from './AuthPage'
import { LOGIN_PATH } from './loginRoute'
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
  signOutEverywhere: vi.fn(async () => {}),
  deleteAccount: vi.fn(async () => {}),
}

const page = (props: Partial<Session> = {}, onClose = vi.fn()) => {
  render(<AuthPage session={{ ...session, ...props }} onClose={onClose} />)
  return onClose
}

const fill = async (email: string, password: string) => {
  await userEvent.type(screen.getByLabelText(/^email$/i), email)
  await userEvent.type(screen.getByLabelText(/contraseña/i), `${password}{Enter}`)
}

afterEach(() => history.replaceState(null, '', '/'))

describe('AuthPage', () => {
  it('shows email, password and only the providers the server has keys for', () => {
    page({ providers: ['github'] })
    expect(screen.getByRole('dialog', { name: /entra en tu cuenta/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/contraseña/i)).toHaveAttribute('type', 'password')
    expect(screen.getByRole('button', { name: /github/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /google/i })).not.toBeInTheDocument()
  })

  it('without providers has no "or" divider', () => {
    page({ providers: [] })
    expect(screen.queryByText(/o con tu email/i)).not.toBeInTheDocument()
  })

  it('signs in with email and password', async () => {
    const signIn = vi.fn(async () => {})
    page({ signIn })
    await fill('ana@example.com', 'correct horse')
    expect(signIn).toHaveBeenCalledWith('ana@example.com', 'correct horse')
  })

  it('creates an account from its tab, and asks for 8 characters first', async () => {
    const signUp = vi.fn(async () => {})
    page({ signUp })
    await userEvent.click(screen.getByRole('button', { name: /^crear cuenta$/i, pressed: false }))
    expect(screen.getByRole('heading', { name: /crea tu cuenta/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/contraseña/i)).toHaveAttribute('autocomplete', 'new-password')
    await fill('ana@example.com', 'short')
    expect(signUp).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent(/al menos 8 caracteres/i)
    await userEvent.type(screen.getByLabelText(/contraseña/i), ' enough{Enter}')
    expect(signUp).toHaveBeenCalledWith('ana@example.com', 'short enough')
  })

  it('says why the server refused', async () => {
    const signIn = vi.fn(async () => {
      throw new AuthError('INVALID_EMAIL_OR_PASSWORD')
    })
    page({ signIn })
    await fill('ana@example.com', 'wrong password')
    expect(await screen.findByText(/email o contraseña incorrectos/i)).toBeInTheDocument()
  })

  it('rejects an invalid email without calling the server', async () => {
    const signIn = vi.fn(async () => {})
    page({ signIn })
    await fill('nope', 'correct horse')
    expect(signIn).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent(/email válido/i)
    await userEvent.click(screen.getByRole('button', { name: /^crear cuenta$/i, pressed: false }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('starts GitHub or Google sign-in', async () => {
    const signInWithProvider = vi.fn(async () => {})
    page({ signInWithProvider })
    await userEvent.click(screen.getByRole('button', { name: /continuar con google/i }))
    expect(signInWithProvider).toHaveBeenCalledWith('google')
  })

  it('shows the reason when a provider sign-in came back refused', () => {
    page({ returnError: 'account_not_linked' })
    expect(screen.getByText(/ya tiene una cuenta con contraseña/i)).toBeInTheDocument()
  })

  it('closes with Back and with Escape', async () => {
    const onClose = page()
    await userEvent.click(screen.getByRole('button', { name: /volver/i }))
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})

describe('AccountMenu', () => {
  it('signed out: the button goes to the sign-in page instead of opening a form', async () => {
    render(<AccountMenu session={session} />)
    await userEvent.click(screen.getByRole('button', { name: /entrar/i }))
    expect(location.pathname).toBe(LOGIN_PATH)
    expect(screen.queryByLabelText(/contraseña/i)).not.toBeInTheDocument()
  })

  it('signed in: shows the email and a sign-out button', async () => {
    const signOut = vi.fn(async () => {})
    render(<AccountMenu session={{ ...session, user: { email: 'ana@example.com' }, signOut }} />)
    await userEvent.click(screen.getByRole('button', { name: /cuenta/i }))
    expect(screen.getByText('ana@example.com')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /cerrar sesión/i }))
    expect(signOut).toHaveBeenCalled()
  })
})
