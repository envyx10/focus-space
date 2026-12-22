import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/app/App'
import { DEFAULT_PREFS, loadPrefs, MAX_SCENES, PREFS_KEY, type Scene } from '@/features/prefs/prefs'
import { resetReceivedMix } from './mixLink'

const scene = (name: string): Scene => ({ name, volumes: { ...DEFAULT_PREFS.volumes, wind: 0.3 }, variants: DEFAULT_PREFS.variants })
const store = (over: object) => localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 2, calm: true, ...over }))
const open = (search: string) => {
  history.replaceState(null, '', `/${search}`)
  resetReceivedMix()
  render(<App />)
  return screen.queryByRole('dialog', { name: 'Te han compartido una mezcla' })
}
const LINK = '?mix=rain.ventana:45,fire.chimenea:20&name=Lluvia%20y%20fuego'
const press = (name: string) => userEvent.click(within(screen.getByRole('dialog', { name: 'Te han compartido una mezcla' })).getByRole('button', { name }))

describe('a shared mix link', () => {
  beforeEach(() => store({ volumes: { wind: 0.6 }, muted: true }))
  afterEach(() => {
    history.replaceState(null, '', '/')
    resetReceivedMix()
    localStorage.clear()
  })

  it('offers the mix without changing anything, and closing leaves everything as it was', async () => {
    const card = open(LINK)!
    expect(within(card).getByText('Lluvia y fuego')).toBeInTheDocument()
    expect(within(card).getByText('Lluvia · Fuego')).toBeInTheDocument()
    expect(location.search).toBe('')
    // it goes alone: the Christmas greeting waits for the next visit
    expect(screen.queryByRole('dialog', { name: /feliz navidad/i })).not.toBeInTheDocument()
    await press('Cerrar')
    expect(card).not.toBeInTheDocument()
    expect(loadPrefs()).toMatchObject({ muted: true, scenes: [], volumes: { ...DEFAULT_PREFS.volumes, wind: 0.6 } })
  })

  it('Apply plays exactly that mix, unmuted; then Save keeps it and the card goes', async () => {
    const card = open(LINK)
    await press('Aplicar')
    const p = loadPrefs()
    expect(p.volumes).toEqual({ ...DEFAULT_PREFS.volumes, rain: 0.45, fire: 0.2 })
    expect(p.variants).toMatchObject({ rain: 'ventana', fire: 'chimenea' })
    expect(p.muted).toBe(false)
    expect(p.scenes).toEqual([])
    await press('Guardar')
    expect(loadPrefs().scenes.map((s) => s.name)).toEqual(['Lluvia y fuego'])
    expect(card).not.toBeInTheDocument()
  })

  it('Space right after opening the link does not apply it: it stays the timer’s key', async () => {
    open(LINK)
    await userEvent.keyboard(' ')
    expect(loadPrefs().volumes).toEqual({ ...DEFAULT_PREFS.volumes, wind: 0.6 })
    expect(screen.queryByRole('button', { name: 'Iniciar' })).not.toBeInTheDocument()
  })

  it('works with the keyboard alone: the focus stays in the card after Apply', async () => {
    const card = open(LINK)
    await userEvent.keyboard('{Tab}{Enter}')
    expect(loadPrefs().volumes.rain).toBe(0.45)
    await userEvent.keyboard('{Tab}')
    expect(within(card!).getByRole('button', { name: 'Guardar' })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(card).not.toBeInTheDocument()
  })

  it('Save keeps a mix of yours with the same name, and does not touch what plays', async () => {
    store({ volumes: { wind: 0.6 }, scenes: [scene('Lluvia y fuego')] })
    open(LINK)
    await press('Guardar')
    const p = loadPrefs()
    expect(p.scenes.map((s) => s.name)).toEqual(['Lluvia y fuego', 'Lluvia y fuego 2'])
    expect(p.scenes[0].volumes.wind).toBe(0.3)
    expect(p.volumes).toEqual({ ...DEFAULT_PREFS.volumes, wind: 0.6 })
    expect(screen.getByText('Guardada en tus mezclas.')).toBeInTheDocument()
  })

  it('with every place taken, Save says so and deletes none', async () => {
    const names = Array.from({ length: MAX_SCENES }, (_, i) => `Mezcla ${i}`)
    store({ scenes: names.map(scene) })
    open(LINK)
    await press('Guardar')
    expect(screen.getByText(/Ya tienes 8 mezclas guardadas/)).toBeInTheDocument()
    expect(loadPrefs().scenes.map((s) => s.name)).toEqual(names)
    // it can still be applied, and the warning makes way for what happened
    await press('Aplicar')
    expect(screen.queryByText(/Ya tienes 8 mezclas guardadas/)).not.toBeInTheDocument()
    expect(screen.getByText('Ya está sonando.')).toBeInTheDocument()
  })

  it('shows a name with HTML as plain text', () => {
    const card = open(`?mix=rain.suave:50&name=${encodeURIComponent('<img src=x>')}`)!
    expect(within(card).getByText('<img src=x>')).toBeInTheDocument()
    expect(card.querySelector('img')).toBeNull()
  })

  it('a link with nothing valid shows no card', () => {
    expect(open('?mix=lava.roja:50,rain.suave:0&name=Hola')).toBeNull()
  })
})

describe('sharing', () => {
  afterEach(() => {
    localStorage.clear()
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, 'share')
    Reflect.deleteProperty(window, 'matchMedia')
  })
  // user-event brings its own clipboard, which navigator.clipboard then reads back
  const user = () => userEvent.setup()

  it('copies the current mix from the mixer and says so', async () => {
    store({ volumes: { rain: 0.5 } })
    localStorage.setItem('focus-space:xmas-notice', String(new Date().getFullYear()))
    const u = user()
    render(<App />)
    await u.click(screen.getByRole('button', { name: 'Compartir mezcla' }))
    expect(await screen.findByText('Enlace copiado')).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe(`${location.origin}/?mix=rain.suave:50`)
  })

  it('has nothing to share while every sound is off', () => {
    store({})
    render(<App />)
    expect(screen.getByRole('button', { name: 'Compartir mezcla' })).toBeDisabled()
  })

  it('shares a saved mix by its name from Settings', async () => {
    store({ scenes: [scene('Mi viento')] })
    localStorage.setItem('focus-space:xmas-notice', String(new Date().getFullYear()))
    const u = user()
    render(<App />)
    await u.click(screen.getByRole('button', { name: /^Ajustes/ }))
    await u.click(screen.getByRole('button', { name: 'Compartir mezcla Mi viento' }))
    expect(await navigator.clipboard.readText()).toBe(`${location.origin}/?mix=wind.suave:30&name=Mi%20viento`)
  })
})
