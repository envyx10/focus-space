import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import App from '@/app/App'
import { DEFAULT_PREFS, loadPrefs, MAX_SCENES, PREFS_KEY, type Scene } from '@/features/prefs/prefs'
import { seasonYear } from '@/features/visual/season'

const scene = (name: string): Scene => ({ name, volumes: { ...DEFAULT_PREFS.volumes, wind: 0.3 }, variants: DEFAULT_PREFS.variants })
const start = (over: object) => {
  localStorage.setItem('focus-space:xmas-notice', String(seasonYear()))
  localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 2, calm: true, ...over }))
  render(<App />)
}
const star = () => screen.getByRole('button', { name: 'Mis mezclas' })
const open = async () => {
  await userEvent.click(star())
  return within(screen.getByRole('dialog', { name: 'Mis mezclas' }))
}
const names = () => loadPrefs().scenes.map((s) => s.name)

describe('saved mixes beside the mixer', () => {
  afterEach(() => localStorage.clear())

  it('saves what is playing and brings it back, without opening Settings', async () => {
    start({ volumes: { zen: 0.4 }, variants: { zen: 'gong' } })
    const panel = await open()
    // Letters and spaces that are app shortcuts elsewhere (M mutes, Space runs the timer) are just text here.
    await userEvent.type(panel.getByRole('textbox', { name: 'Nombre de la mezcla' }), 'calma mn f{Enter}')
    expect(names()).toEqual(['calma mn f'])
    expect(loadPrefs()).toMatchObject({ muted: false, calm: true })

    // Zen has no square, but it plays, so it can be turned down.
    screen.getByRole('slider', { name: 'Volumen Meditación' }).focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(loadPrefs().volumes.zen).toBe(0.35)

    await userEvent.click(panel.getByRole('button', { name: 'calma mn f' }))
    expect(loadPrefs().volumes.zen).toBe(0.4)
    expect(loadPrefs().variants.zen).toBe('gong')
  })

  it('with no sound on there is nothing to save, and it says so', async () => {
    start({})
    const panel = await open()
    await userEvent.type(panel.getByRole('textbox'), 'Nada{Enter}')
    expect(panel.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    expect(panel.getByRole('status')).toHaveTextContent('Sube algún sonido')
    expect(names()).toEqual([])
  })

  it('when full it never drops a mix: a new name waits for a free place, a repeated one replaces', async () => {
    const all = Array.from({ length: MAX_SCENES }, (_, i) => `Mezcla ${i}`)
    start({ volumes: { rain: 0.5 }, scenes: all.map(scene) })
    const panel = await open()
    const box = panel.getByRole('textbox')
    await userEvent.type(box, 'Otra{Enter}')
    expect(names()).toEqual(all)
    expect(panel.getByRole('status')).toHaveTextContent('Borra una')

    await userEvent.clear(box)
    await userEvent.type(box, 'Mezcla 0{Enter}')
    expect(names()).toHaveLength(MAX_SCENES)
    expect(loadPrefs().scenes.find((s) => s.name === 'Mezcla 0')!.volumes.rain).toBe(0.5)

    await userEvent.click(panel.getByRole('button', { name: 'Borrar mezcla Mezcla 1' }))
    expect(screen.getByRole('dialog', { name: 'Mis mezclas' })).toHaveFocus()
    await userEvent.type(box, 'Otra{Enter}')
    expect(names()).toContain('Otra')
    expect(names()).not.toContain('Mezcla 1')
  })

  it('playing a mix also turns the sound back on, where the sleep timer or M left it muted', async () => {
    start({ muted: true, scenes: [scene('Viento')] })
    await userEvent.click((await open()).getByRole('button', { name: 'Viento' }))
    expect(loadPrefs()).toMatchObject({ muted: false, volumes: { wind: 0.3 } })
  })

  it('saving with the button leaves the focus in the name field, not on the page', async () => {
    start({ volumes: { rain: 0.5 } })
    const panel = await open()
    await userEvent.type(panel.getByRole('textbox'), 'Lluvia')
    await userEvent.tab()
    expect(panel.getByRole('button', { name: 'Guardar' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(names()).toEqual(['Lluvia'])
    expect(panel.getByRole('textbox')).toHaveFocus()
  })

  it('Escape closes it and gives the focus back to the star', async () => {
    start({ volumes: { rain: 0.5 } })
    const panel = await open()
    await userEvent.click(panel.getByRole('textbox'))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Mis mezclas' })).not.toBeInTheDocument()
    expect(star()).toHaveFocus()
  })
})
