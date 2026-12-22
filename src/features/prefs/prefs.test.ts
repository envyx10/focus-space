import { describe, expect, it } from 'vitest'
import { DEFAULT_PREFS, loadPrefs, moveSlot, PREFS_KEY, replaceSlot, savePrefs, SLOT_COUNT } from './prefs'

describe('prefs', () => {
  it('defaults: every ambient channel silent until the user raises it', () => {
    expect(loadPrefs()).toEqual(DEFAULT_PREFS)
    expect(Object.values(DEFAULT_PREFS.volumes).every((v) => v === 0)).toBe(true)
  })

  it('falls back on corrupt JSON', () => {
    localStorage.setItem(PREFS_KEY, '{nope')
    expect(loadPrefs()).toEqual(DEFAULT_PREFS)
  })

  it('fills missing keys from defaults', () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 1, volumes: { rain: 0.2 } }))
    const p = loadPrefs()
    expect(p.volumes).toEqual({ ...DEFAULT_PREFS.volumes, rain: 0.2 })
    expect(p.variants).toEqual(DEFAULT_PREFS.variants)
  })

  it('rejects out-of-range volumes and unknown variants', () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 1, volumes: { rain: 7 }, variants: { rain: 'lava' } }))
    const p = loadPrefs()
    expect(p.volumes.rain).toBe(0)
    expect(p.variants.rain).toBe('suave')
  })


  it('mixer squares: unknown and repeated ids dropped, short lists topped up to SLOT_COUNT', () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 1, slots: ['asmr', 'lava', 'asmr', 'rain'] }))
    const slots = loadPrefs().slots
    expect(slots).toHaveLength(SLOT_COUNT)
    expect(slots.slice(0, 3)).toEqual(['asmr', 'rain', 'fire'])
    expect(new Set(slots).size).toBe(SLOT_COUNT)
  })

  it('replaceSlot swaps a channel that is already shown; moveSlot shifts the rest', () => {
    const s = DEFAULT_PREFS.slots
    expect(replaceSlot(s, 0, 'asmr')).toEqual(['asmr', ...s.slice(1)])
    expect(replaceSlot(s, 0, 'cafe')).toEqual(['cafe', 'fire', 'rain', ...s.slice(3)])
    expect(moveSlot(['a', 'b', 'c'] as never[], 0, 2)).toEqual(['b', 'c', 'a'])
    expect(moveSlot(s, 0, -1)).toBe(s)
  })

  it('typeface defaults to Mono and rejects unknown ids', () => {
    expect(loadPrefs().font).toBe('mono')
    localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 1, font: 'grotesk' }))
    expect(loadPrefs().font).toBe('grotesk')
    localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 1, font: 'comic' }))
    expect(loadPrefs().font).toBe('mono')
  })

  it('a saved typeface that no longer exists falls back to the default', () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 1, font: 'editorial' }))
    expect(loadPrefs().font).toBe('mono')
  })

  it('round-trips', () => {
    const p = { ...DEFAULT_PREFS, lofiVolume: 0.3 }
    savePrefs(p)
    expect(loadPrefs().lofiVolume).toBe(0.3)
  })
})

describe('prefs added from the beta feedback', () => {
  it('new options default to the old behaviour', () => {
    const p = loadPrefs()
    expect(p).toMatchObject({ chimeVolume: 0.4, notify: false, calm: false, muted: false, textScale: 'm', lofiStation: 0, scenes: [] })
  })

  it('keeps a saved scene, trimming junk and unknown variants', () => {
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({ v: 1, scenes: [{ name: ' Examen ', volumes: { rain: 0.5, fire: 9 }, variants: { rain: 'tienda', wind: 'lava' } }, { name: '' }, 3], textScale: 'huge', chimeVolume: 4 }),
    )
    const p = loadPrefs()
    expect(p.scenes).toEqual([{ name: 'Examen', volumes: { ...DEFAULT_PREFS.volumes, rain: 0.5 }, variants: { ...DEFAULT_PREFS.variants, rain: 'tienda' } }])
    expect(p.textScale).toBe('m')
    expect(p.chimeVolume).toBe(0.4)
  })

  it('prefs and mixes from before the meditation channel keep their bowl, and get the new channel silent', () => {
    const { zen: _v, ...volumes } = { ...DEFAULT_PREFS.volumes, drone: 0.4 }
    const { zen: _w, ...variants } = { ...DEFAULT_PREFS.variants, drone: 'cuenco' }
    localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 2, volumes, variants, scenes: [{ name: 'Cuenco', volumes, variants }], lofiStation: 17 }))
    const p = loadPrefs()
    for (const mix of [p, p.scenes[0]]) {
      expect(mix.volumes).toEqual({ ...volumes, zen: 0 })
      expect(mix.variants).toEqual({ ...variants, zen: 'cuenco' })
    }
    expect(p.lofiStation).toBe(17)
  })

  it('prefs and mixes from before the city and objects channels keep what they had, and get the new ones silent', () => {
    const { city: _a, things: _b, ...volumes } = { ...DEFAULT_PREFS.volumes, travel: 0.4 }
    const { city: _c, things: _d, ...variants } = { ...DEFAULT_PREFS.variants, travel: 'avion' }
    localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 2, volumes, variants, scenes: [{ name: 'Vuelo', volumes, variants }] }))
    const p = loadPrefs()
    for (const mix of [p, p.scenes[0]]) {
      expect(mix.volumes).toEqual({ ...volumes, city: 0, things: 0 })
      expect(mix.variants).toEqual({ ...variants, city: 'noche', things: 'reloj' })
    }
  })

  it('breathing: older prefs get the guide as it was, and wrong values fall back one by one', () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 2 }))
    expect(loadPrefs().breath).toEqual({ technique: 'resonance', minutes: 0, sound: false, vibrate: false })
    localStorage.setItem(PREFS_KEY, JSON.stringify({ v: 2, breath: { technique: 'box', minutes: 4, sound: true, vibrate: 'yes' } }))
    expect(loadPrefs().breath).toEqual({ technique: 'box', minutes: 0, sound: true, vibrate: false })
  })
})
