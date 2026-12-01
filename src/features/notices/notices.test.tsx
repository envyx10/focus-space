import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SurveyEntry from './SurveyEntry'
import { SURVEY_KEY } from './survey'
import UpdateBadge from './UpdateBadge'
import { useUpdateAvailable } from './useUpdateAvailable'

describe('useUpdateAvailable', () => {
  afterEach(() => vi.unstubAllGlobals())

  function Probe({ current }: { current: string }) {
    return <p>{useUpdateAvailable(current) ? 'new' : 'same'}</p>
  }
  const serve = (build: string) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ build }))))

  it('flags a different deployed build', async () => {
    serve('b2')
    render(<Probe current="b1" />)
    await waitFor(() => expect(screen.getByText('new')).toBeInTheDocument())
  })

  it('stays quiet on the same build, and in dev (no build id)', async () => {
    serve('b1')
    render(<Probe current="b1" />)
    render(<Probe current="" />)
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
    expect(screen.queryByText('new')).toBeNull()
  })
})

describe('UpdateBadge', () => {
  it('is hidden until a newer version is out', () => {
    const { container } = render(<UpdateBadge available={false} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('reloads in one press, with no way to put it off', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...location, reload })
    render(<UpdateBadge available />)
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.queryByText(/más tarde/i)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /versión nueva/i }))
    expect(reload).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})

describe('SurveyEntry', () => {
  afterEach(() => vi.unstubAllGlobals())

  // No provider: the UI falls back to Spanish, the source language, whatever jsdom's navigator says.
  const openForm = async () => {
    render(<SurveyEntry />)
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /dar mis ideas/i }))
  }
  const idea = () => screen.getByRole('textbox', { name: /qué te gustaría/i })

  it('is always there, and opens the form', async () => {
    await openForm()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('steps out of the way while a focus session runs, keeping its place', () => {
    const { container, rerender } = render(<SurveyEntry away />)
    const card = container.querySelector('.sv-entry')!
    expect(card).toHaveAttribute('data-away')
    expect(card).toHaveAttribute('inert')
    rerender(<SurveyEntry away={false} />)
    expect(card).not.toHaveAttribute('data-away')
  })

  it('closing the card leaves a pill for good, which still opens the form', async () => {
    const { unmount } = render(<SurveyEntry />)
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar' }))
    expect(screen.queryByText(/qué te gustaría ver en/i)).toBeNull()
    unmount()
    render(<SurveyEntry />)
    expect(screen.queryByRole('button', { name: 'Ocultar' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /^ideas$/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('sends the idea and the ticked features, then thanks', async () => {
    const send = vi.fn(async () => new Response('{"ok":true}'))
    vi.stubGlobal('fetch', send)
    await openForm()
    expect(screen.getByRole('button', { name: /^enviar$/i })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Radio' }))
    await userEvent.type(idea(), 'Más radios de R&B')
    await userEvent.click(screen.getByRole('button', { name: /^enviar$/i }))
    await waitFor(() => expect(screen.getByText('¡Gracias!')).toBeInTheDocument())
    const [path, init] = send.mock.calls[0] as unknown as [string, RequestInit]
    expect(path).toBe('/api/feedback')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({ idea: 'Más radios de R&B', uses: ['radio'], lang: 'es', website: '' })
    // Closing leaves a small pill in place, ready for another idea, and it stays a pill.
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: /otra idea/i })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(SURVEY_KEY)!)).toEqual({ stage: 'sent' })
  })

  it('sends with Ctrl + Enter from the idea field', async () => {
    const send = vi.fn(async () => new Response('{"ok":true}'))
    vi.stubGlobal('fetch', send)
    await openForm()
    await userEvent.type(idea(), 'atajo{Control>}{Enter}{/Control}')
    await waitFor(() => expect(screen.getByText('¡Gracias!')).toBeInTheDocument())
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('closes from the X, but Escape never throws away a typed idea', async () => {
    await openForm()
    await userEvent.type(idea(), 'algo')
    await userEvent.keyboard('{Escape}')
    expect(idea()).toHaveValue('algo')
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes on Escape while the idea is empty', async () => {
    await openForm()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps the text and says so when sending fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })))
    await openForm()
    await userEvent.type(idea(), 'idea')
    await userEvent.click(screen.getByRole('button', { name: /^enviar$/i }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(idea()).toHaveValue('idea')
  })
})
