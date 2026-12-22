import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_PREFS, SCENE_NAME_MAX, type Scene } from '@/features/prefs/prefs'
import type { ChannelId } from './channels'
import { cameWithMix, dismissMix, formatMix, freeName, parseMix, receivedMix, resetReceivedMix, type Mix } from './mixLink'

const mix = (volumes: Partial<Record<ChannelId, number>>, variants: Partial<Record<ChannelId, string>> = {}): Mix => ({
  volumes: { ...DEFAULT_PREFS.volumes, ...volumes },
  variants: { ...DEFAULT_PREFS.variants, ...variants },
})
const query = (url: string) => new URL(url).search

describe('formatMix', () => {
  it('writes only what plays, in a short readable form', () => {
    const url = formatMix(mix({ rain: 0.45, fire: 0.2, keys: 0.3 }, { rain: 'ventana', fire: 'chimenea', keys: 'azul' }), 'Lluvia y teclado', 'https://focuspace.es')
    expect(url).toBe('https://focuspace.es/?mix=rain.ventana:45,fire.chimenea:20,keys.azul:30&name=Lluvia%20y%20teclado')
  })

  it('leaves the name out when there is none', () => {
    expect(formatMix(mix({ rain: 1 }), '', 'https://x.test')).toBe('https://x.test/?mix=rain.suave:100')
  })
})

describe('parseMix', () => {
  it.each(['Lluvia y teclado', 'R&B + café = 100%', '#1 <b>?', 'Noche 🌙', ''])('round-trips a mix called "%s"', (name) => {
    const m = mix({ rain: 0.45, tones: 0.07, spatial: 1 }, { rain: 'tormenta', tones: '432', spatial: 'vaiven' })
    const out = parseMix(query(formatMix(m, name)))!
    expect(out.name).toBe(name)
    expect(out.volumes).toEqual(m.volumes)
    for (const id of ['rain', 'tones', 'spatial'] as const) expect(out.variants[id]).toBe(m.variants[id])
  })

  it('a name cut through an emoji still makes a link', () => {
    expect(parseMix(query(formatMix(mix({ rain: 0.5 }), 'x\ud83c')))?.name).toBe('x\ufffd')
  })

  it('skips channels and recordings that do not exist, and keeps the rest', () => {
    const out = parseMix('?mix=lava.roja:50,rain.lava:50,__proto__.x:50,constructor.name:9,fire.hoguera:40')!
    expect(out.volumes).toEqual({ ...DEFAULT_PREFS.volumes, fire: 0.4 })
  })

  it('keeps volumes within 0–100 and skips what is not a number', () => {
    const { volumes } = parseMix('?mix=rain.suave:900,fire.hoguera:-5,cafe.cafeteria:abc,wind.suave:,keys.azul:1e9,water.rio:NaN,birds.amanecer:33.4')!
    expect(volumes).toEqual({ ...DEFAULT_PREFS.volumes, rain: 1, birds: 0.33 })
  })

  it.each(['', '?mix=', '?name=Hola', '?mix=,,,', '?mix=rain.suave:0', '?mix=nope', '?tab=tasks', `?mix=${'x'.repeat(50_000)}`])('nothing that can play: null (%#)', (search) => {
    expect(parseMix(search)).toBeNull()
  })

  it('cleans the name: one line, no direction tricks, no longer than a saved mix, no half emoji', () => {
    const name = (raw: string) => parseMix(`?${new URLSearchParams({ mix: 'rain.suave:50', name: raw })}`)!.name
    expect(name('  a\n\tb\u0000 ')).toBe('a b')
    expect(name('abc\u202edef')).toBe('abcdef')
    expect(name('x'.repeat(500))).toHaveLength(SCENE_NAME_MAX)
    expect(name(`${'x'.repeat(SCENE_NAME_MAX - 1)}🌙`)).toBe('x'.repeat(SCENE_NAME_MAX - 1))
  })
})

it('freeName never repeats a saved name, nor goes over its length', () => {
  const scenes = (...names: string[]) => names.map((name) => ({ name, ...mix({}) })) as Scene[]
  expect(freeName('Lluvia', scenes('Fuego'))).toBe('Lluvia')
  expect(freeName('Lluvia', scenes('Lluvia', 'Lluvia 2'))).toBe('Lluvia 3')
  const long = 'x'.repeat(SCENE_NAME_MAX)
  expect(freeName(long, scenes(long))).toHaveLength(SCENE_NAME_MAX)
})

describe('receivedMix', () => {
  afterEach(() => {
    history.replaceState(null, '', '/')
    resetReceivedMix()
  })

  it('is read once, leaves the address, and stays until dismissed', () => {
    history.replaceState(null, '', '/?tab=sound&mix=rain.suave:50&name=Hola#x')
    expect(cameWithMix()).toBe(true)
    expect(receivedMix()?.name).toBe('Hola')
    expect(location.search + location.hash).toBe('?tab=sound#x')
    expect(cameWithMix()).toBe(true)
    expect(receivedMix()?.name).toBe('Hola')
    dismissMix()
    expect(cameWithMix()).toBe(false)
    expect(receivedMix()).toBeNull()
  })

  it('a link with nothing valid is cleaned too, and offers nothing', () => {
    history.replaceState(null, '', '/?mix=lava.x:50&name=Hola')
    expect(receivedMix()).toBeNull()
    expect(location.search).toBe('')
  })

  it('another address keeps its own name parameter', () => {
    history.replaceState(null, '', '/?name=otro')
    expect(receivedMix()).toBeNull()
    expect(location.search).toBe('?name=otro')
  })
})
