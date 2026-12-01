import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, type CSSProperties } from 'react'
import FeedbackCard from './FeedbackCard'
import SurveyEntry from './SurveyEntry'
import SurveyHost from './SurveyHost'
import { openSurvey, sendFeedback, SURVEY_KEY, SURVEY_WAIT, takeInvite } from './survey'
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

describe('takeInvite', () => {
  const stored = () => JSON.parse(localStorage.getItem(SURVEY_KEY)!)

  it('asks someone who used the app before this version on their first visit after the update, then never again', () => {
    expect([takeInvite(0, true), takeInvite(1, true), takeInvite(SURVEY_WAIT * 9, true)]).toEqual([true, false, false])
    expect(stored()).toEqual({ seen: true })
  })

  it('waits a day before asking someone new, then asks once', () => {
    expect(takeInvite(1000, false)).toBe(false)
    expect(stored()).toEqual({ since: 1000 })
    expect(takeInvite(1000 + SURVEY_WAIT - 1, false)).toBe(false)
    expect(takeInvite(1000 + SURVEY_WAIT, false)).toBe(true)
    expect(takeInvite(1000 + SURVEY_WAIT * 2, false)).toBe(false)
  })

  it('treats anything else stored before (an older version, a send) as already shown', () => {
    for (const v of [{ stage: 'pill' }, { seen: true }, { seen: true, sent: true }, 'junk']) {
      localStorage.setItem(SURVEY_KEY, JSON.stringify(v))
      expect(takeInvite(SURVEY_WAIT * 9, true)).toBe(false)
    }
  })
})

describe('Survey', () => {
  afterEach(() => vi.unstubAllGlobals())

  // No provider: the UI falls back to Spanish, the source language, whatever jsdom's navigator says.
  const ui = (props: { first?: boolean; away?: boolean } = {}) =>
    render(
      <>
        <SurveyEntry first={props.first ?? true} away={props.away} />
        <SurveyHost />
      </>,
    )
  const openForm = async () => {
    ui()
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /dar mis ideas/i }))
  }
  const idea = () => screen.getByRole('textbox', { name: /qué te gustaría/i })

  it('shows the invitation on the first visit only', () => {
    const { container } = render(<SurveyEntry first={false} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('steps out of the way while a focus session runs, keeping its place', () => {
    const { container, rerender } = render(<SurveyEntry first away />)
    const card = container.querySelector('.sv-entry')!
    expect(card).toHaveAttribute('data-away')
    expect(card).toHaveAttribute('inert')
    rerender(<SurveyEntry first away={false} />)
    expect(card).not.toHaveAttribute('data-away')
  })

  it('closing the invitation removes it', async () => {
    ui()
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar' }))
    expect(screen.queryByText(/qué te gustaría ver en/i)).toBeNull()
  })

  it('opens from anywhere else (Settings) with no invitation on screen', async () => {
    render(<SurveyHost />)
    act(() => openSurvey())
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('sends the idea and the ticked features, thanks, and the invitation goes', async () => {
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
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: /dar mis ideas/i })).toBeNull()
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

describe('Survey fixes', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    history.replaceState(null, '', '/')
  })

  it('a closed invitation stays gone for the visit, even after it remounts', async () => {
    vi.resetModules()
    localStorage.setItem('focus-space:prefs', '{}') // someone who used the app before: asked on this visit
    const { default: Entry } = await import('./SurveyEntry')
    const first = render(<Entry />)
    expect(screen.getByRole('button', { name: 'Ocultar' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar' }))
    first.unmount()
    const again = render(<Entry />)
    expect(again.container).toBeEmptyDOMElement()
  })

  it('a ?survey link opens the form once, and leaves the address', async () => {
    vi.resetModules()
    const { default: Host } = await import('./SurveyHost')
    history.replaceState(null, '', '/?survey&tab=tasks')
    const first = render(<Host />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(location.search).toBe('?tab=tasks')
    first.unmount()
    render(<Host />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it("a 200 that is not the Worker (the SPA's index.html) is not a sent idea", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<!doctype html><html></html>', { headers: { 'content-type': 'text/html' } })))
    const answer = { idea: 'x', uses: [], lang: 'es', website: '' } as const
    expect(await sendFeedback({ ...answer, uses: [] })).toBe(false)
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"ok":true}')))
    expect(await sendFeedback({ ...answer, uses: [] })).toBe(true)
  })

  it("Escape is the dialog's alone: listeners behind it never see it", async () => {
    const behind = vi.fn()
    addEventListener('keydown', behind)
    render(<SurveyHost />)
    act(() => openSurvey())
    await screen.findByRole('dialog')
    await userEvent.keyboard('{Escape}')
    removeEventListener('keydown', behind)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(behind).not.toHaveBeenCalled()
  })
})

describe('Survey theme', () => {
  it("wears the person's accent, though it lives outside .app", async () => {
    render(<SurveyHost themeStyle={{ '--accent': '#22aa55' } as CSSProperties} />)
    act(() => openSurvey())
    await screen.findByRole('dialog')
    expect(document.querySelector<HTMLElement>('.sv-layer')!.style.getPropertyValue('--accent')).toBe('#22aa55')
  })
})

describe('FeedbackCard (Settings)', () => {
  afterEach(() => localStorage.clear())

  it('invites, and its button closes the panel and opens the form', async () => {
    const onOpen = vi.fn()
    render(
      <>
        <FeedbackCard onOpen={onOpen} />
        <SurveyHost />
      </>,
    )
    await userEvent.click(screen.getByRole('button', { name: /enviar ideas/i }))
    expect(onOpen).toHaveBeenCalled()
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('thanks once an idea was sent, and offers to send another', () => {
    localStorage.setItem(SURVEY_KEY, JSON.stringify({ seen: true, sent: true }))
    render(<FeedbackCard />)
    expect(screen.getByText('Gracias por tu idea')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /enviar otra idea/i })).toBeInTheDocument()
  })
})

