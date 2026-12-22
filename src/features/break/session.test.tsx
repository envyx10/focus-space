import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BreathGame from './BreathGame'
import { DEFAULT_BREATH, type BreathPrefs, type BreathSetup } from './setup'

/** An audio clock that runs with the fake timers, and remembers the notes it was given. */
function fakeAudio() {
  const notes: { at: number; end: number; from: number; to: number }[] = []
  const outs: { gain: { setTargetAtTime: ReturnType<typeof vi.fn> } }[] = []
  const node = () => ({ connect: (n: unknown) => n, disconnect: vi.fn() })
  const ctx = {
    state: 'running',
    destination: {},
    get currentTime() {
      return performance.now() / 1000
    },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    createPeriodicWave: () => ({}),
    createGain: () => {
      const g = { ...node(), gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn() } }
      outs.push(g)
      return g
    },
    createOscillator: () => {
      const n = { at: 0, end: 0, from: 0, to: 0 }
      notes.push(n)
      return {
        ...node(),
        setPeriodicWave: vi.fn(),
        frequency: {
          setValueAtTime: (v: number) => (n.from = v),
          exponentialRampToValueAtTime: (v: number, at: number) => ((n.to = v), (n.end = at)),
        },
        start: (at: number) => (n.at = at),
        stop: vi.fn(),
      }
    },
  }
  return { ctx: ctx as unknown as AudioContext, notes, outs }
}

let time: number
let duck: boolean[]
const audio = { current: fakeAudio() }

function Guide({ prefs, muted = false, ...rest }: { prefs?: Partial<BreathPrefs>; muted?: boolean } & Partial<Parameters<typeof BreathGame>[0]>) {
  const [p, setP] = useState({ ...DEFAULT_BREATH, ...prefs })
  const setup: BreathSetup = {
    prefs: p,
    onChange: (patch) => setP((cur) => ({ ...cur, ...patch })),
    muted,
    audio: () => audio.current.ctx,
    onDuck: (on) => duck.push(on),
    onTime: (ms) => (time += ms),
  }
  return <BreathGame mode setup={setup} onClose={() => {}} {...rest} />
}

const pass = (s: number) => act(() => vi.advanceTimersByTime(s * 1000))
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

beforeEach(() => {
  time = 0
  duck = []
  audio.current = fakeAudio()
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('breathing session', () => {
  it('follows the chosen technique, holds included', () => {
    render(<Guide />)
    press(/^resonancia · libre/i)
    press(/^caja/i)
    expect(screen.getByRole('button', { name: /^caja 4 · 4 · 4 · 4/i })).toHaveAttribute('aria-pressed', 'true')
    pass(1)
    expect(screen.getByText('Inspira')).toBeInTheDocument()
    pass(4)
    expect(screen.getByText('Mantén')).toBeInTheDocument()
    pass(4)
    expect(screen.getByText('Suelta')).toBeInTheDocument()
    pass(4)
    expect(screen.getByText('Mantén')).toBeInTheDocument()
    // the explanation is the technique's own, with its source
    press('¿Por qué así?')
    expect(screen.getByText('Cuatro tiempos iguales')).toBeInTheDocument()
    expect(screen.getByText(/Marchant et al. \(2025\)/)).toBeInTheDocument()
  })

  it('a session with a length ends with its summary, counts its time once and can start again', () => {
    render(<Guide prefs={{ minutes: 3 }} />)
    pass(179)
    expect(screen.queryByText('Ya está')).not.toBeInTheDocument()
    pass(2)
    expect(screen.getByText('Ya está')).toBeInTheDocument()
    expect(screen.getByText('3 min · 18 respiraciones')).toBeInTheDocument()
    pass(60)
    expect(time).toBeCloseTo(180_000, -1)
    press('Otra vez')
    pass(5)
    expect(screen.getByText('Suelta')).toBeInTheDocument()
    pass(176)
    expect(screen.getByText('3 min · 18 respiraciones')).toBeInTheDocument()
    expect(time).toBeCloseTo(360_000, -1)
  })

  it('free goes on with no end, and leaving keeps what was breathed', () => {
    const { unmount } = render(<Guide />)
    pass(605)
    expect(screen.queryByText('Ya está')).not.toBeInTheDocument()
    expect(document.querySelector('.br-score b')).toHaveTextContent('60')
    unmount()
    expect(time).toBeGreaterThan(604_000)
    expect(time).toBeLessThan(606_000)
  })

  it('free in a tab nobody looks at is not counted as breathing', () => {
    render(<Guide />)
    pass(20)
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    const before = time
    pass(120)
    expect(time - before).toBeLessThan(10_000)
  })

  it('nor is a paused break left open in a hidden tab', () => {
    render(<Guide mode={false} remaining="4:00" />)
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    pass(3600)
    expect(time).toBe(0)
  })

  it('free under another view of the phone shell is not counted either', () => {
    render(
      <div className="m-view">
        <Guide />
      </div>,
    )
    pass(120)
    expect(time).toBe(0)
  })

  it('in a break it lasts the break, and the end tells what was breathed', () => {
    const { rerender } = render(<Guide mode={false} prefs={{ minutes: 1 }} remaining="4:00" />)
    expect(screen.getByRole('button', { name: /^resonancia · el descanso/i })).toBeInTheDocument()
    pass(121)
    expect(screen.queryByText('Ya está')).not.toBeInTheDocument()
    rerender(<Guide mode={false} prefs={{ minutes: 1 }} remaining="0:00" ended />)
    expect(screen.getByRole('status')).toHaveTextContent('Se acabó el descanso. Vuelta al foco2 min · 12 respiraciones')
    expect(time).toBeGreaterThan(120_000)
  })
})

describe('next to a voice practice and zen', () => {
  const panel = () => document.querySelector('.br-set')

  it('the open options go away with the foot that closes them', () => {
    const { rerender } = render(<Guide />)
    press(/^resonancia/i)
    expect(panel()).toBeInTheDocument()
    rerender(<Guide zen />)
    expect(panel()).not.toBeInTheDocument()
    rerender(<Guide />)
    press(/^resonancia/i)
    press(/^tres respiraciones/i)
    expect(panel()).not.toBeInTheDocument()
  })

  it('a break that ends under a voice claims no paced breaths', () => {
    const { rerender } = render(<Guide mode={false} remaining="4:00" />)
    press(/^tres respiraciones/i)
    pass(120)
    rerender(<Guide mode={false} remaining="0:00" ended />)
    expect(screen.getByRole('status')).toHaveTextContent(/^Se acabó el descanso. Vuelta al foco$/)
    expect(document.querySelector('.br-score b')).toHaveTextContent('0')
  })
})

describe('sound guide', () => {
  it('rises in, falls out and is silent on the holds, each on time, and the rest steps back meanwhile', () => {
    const { unmount } = render(<Guide prefs={{ technique: 'box', sound: true }} />)
    const t0 = performance.now() / 1000
    pass(1)
    const { notes, outs } = audio.current
    expect(notes[0].at - t0).toBeCloseTo(0)
    expect(notes[0].to).toBeGreaterThan(notes[0].from)
    expect(notes[1].at - t0).toBeCloseTo(8)
    expect(notes[1].end - t0).toBeCloseTo(12)
    expect(notes[1].to).toBeLessThan(notes[1].from)
    expect(notes[2].at - t0).toBeCloseTo(16)
    pass(200)
    // no phase is planned twice
    expect(new Set(notes.map((n) => n.at)).size).toBe(notes.length)
    expect(duck).toEqual([true])
    unmount()
    expect(duck).toEqual([true, false])
    expect(outs[0].gain.setTargetAtTime).toHaveBeenCalledWith(0, expect.any(Number), expect.any(Number))
  })

  it('plans nothing past the end of the session, and the rest comes back there', () => {
    render(<Guide prefs={{ minutes: 1, sound: true }} />)
    const t0 = performance.now() / 1000
    pass(59)
    expect(Math.max(...audio.current.notes.map((n) => n.end)) - t0).toBeCloseTo(60)
    expect(duck).toEqual([true])
    pass(3)
    expect(duck).toEqual([true, false])
  })

  it('starts and stops with its switch without restarting the breath, and is silent while everything is muted', () => {
    const { rerender } = render(<Guide />)
    pass(6)
    expect(audio.current.notes).toHaveLength(0)
    press(/^resonancia/i)
    fireEvent.click(screen.getByRole('switch', { name: /sonido/i }))
    // half way through the out-breath: it joins there, falling
    expect(audio.current.notes[0].end * 1000 - performance.now()).toBeCloseTo(4000, -2)
    fireEvent.click(screen.getByRole('switch', { name: /sonido/i }))
    expect(duck).toEqual([true, false])
    fireEvent.click(screen.getByRole('switch', { name: /sonido/i }))
    rerender(<Guide muted />)
    expect(duck).toEqual([true, false, true, false])
  })

  it('plans again from the right moment after the system suspended the audio', () => {
    let lag = 0
    Object.defineProperty(audio.current.ctx, 'currentTime', { get: () => performance.now() / 1000 - lag })
    render(<Guide prefs={{ sound: true }} />)
    const t0 = performance.now() / 1000
    pass(12)
    const before = audio.current.notes.length
    lag = 5
    pass(1)
    const again = audio.current.notes.slice(before)
    // the in-breath of the second round, from its middle; the next out-breath 14 s in, by the page's clock
    expect(again[1].at + lag - t0).toBeCloseTo(14)
  })
})

describe('vibration', () => {
  const vibrate = vi.fn()
  beforeEach(() => {
    vibrate.mockClear()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
  })
  afterEach(() => void Reflect.deleteProperty(navigator, 'vibrate'))

  it('ticks on every change of phase, only inside the phone shell and only when on', () => {
    const shell = document.body.appendChild(document.createElement('div'))
    shell.className = 'm-app'
    const phone = render(<Guide prefs={{ vibrate: true }} />, { container: shell.appendChild(document.createElement('div')) })
    pass(3)
    expect(vibrate).not.toHaveBeenCalled()
    pass(18)
    // 4 (out), 10 (in), 14 (out), 20 (in)
    expect(vibrate).toHaveBeenCalledTimes(4)
    phone.unmount()
    shell.remove()
    vibrate.mockClear()
    render(<Guide prefs={{ vibrate: true }} />)
    pass(21)
    expect(vibrate).not.toHaveBeenCalled()
    press(/^resonancia/i)
    expect(screen.queryByRole('switch', { name: 'Vibración' })).not.toBeInTheDocument()
  })
})
