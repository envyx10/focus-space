import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Notices from './Notices'
import { SURVEY_KEY, takeSurveyTurn } from './survey'
import { useUpdateAvailable } from './useUpdateAvailable'

describe('takeSurveyTurn', () => {
  it('waits for the third launch, then shows once ever', () => {
    expect([takeSurveyTurn(), takeSurveyTurn(), takeSurveyTurn(), takeSurveyTurn()]).toEqual([false, false, true, false])
    expect(JSON.parse(localStorage.getItem(SURVEY_KEY)!)).toEqual({ launches: 3, shown: true })
  })

  it('survives garbage in storage', () => {
    localStorage.setItem(SURVEY_KEY, '"nope"')
    expect(takeSurveyTurn()).toBe(false)
    expect(JSON.parse(localStorage.getItem(SURVEY_KEY)!)).toEqual({ launches: 1, shown: false })
  })
})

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

describe('Notices', () => {
  // No provider: the UI falls back to Spanish, the source language, whatever jsdom's navigator says.
  const ui = (props: Parameters<typeof Notices>[0]) => render(<Notices {...props} />)

  it('renders nothing when there is nothing to say', () => {
    const { container } = ui({ updateAvailable: false, survey: false })
    expect(container).toBeEmptyDOMElement()
  })

  afterEach(() => vi.unstubAllGlobals())

  const idea = () => screen.getByRole('textbox', { name: /qué te gustaría/i })

  it('offers a reload, and the survey after "later"', async () => {
    ui({ updateAvailable: true, survey: true })
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /más tarde/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('closes the survey when declined, without sending anything', async () => {
    const send = vi.fn()
    vi.stubGlobal('fetch', send)
    ui({ updateAvailable: false, survey: true })
    await userEvent.click(screen.getByRole('button', { name: /no, gracias/i }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(send).not.toHaveBeenCalled()
  })

  it('sends the idea and the ticked features, then thanks', async () => {
    const send = vi.fn(async () => new Response('{"ok":true}'))
    vi.stubGlobal('fetch', send)
    ui({ updateAvailable: false, survey: true })
    await userEvent.click(screen.getByRole('button', { name: /dar mis ideas/i }))
    expect(screen.getByRole('button', { name: /^enviar$/i })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Radio' }))
    await userEvent.type(idea(), 'Más radios de R&B')
    await userEvent.click(screen.getByRole('button', { name: /^enviar$/i }))
    await waitFor(() => expect(screen.getByText('¡Gracias!')).toBeInTheDocument())
    const [path, init] = send.mock.calls[0] as unknown as [string, RequestInit]
    expect(path).toBe('/api/feedback')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({ idea: 'Más radios de R&B', uses: ['radio'], lang: 'es', website: '' })
  })

  it('keeps the text and says so when sending fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })))
    ui({ updateAvailable: false, survey: true })
    await userEvent.click(screen.getByRole('button', { name: /dar mis ideas/i }))
    await userEvent.type(idea(), 'idea')
    await userEvent.click(screen.getByRole('button', { name: /^enviar$/i }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(idea()).toHaveValue('idea')
  })
})
