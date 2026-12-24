/** Violet. The orange the app started with stays as the second pick. */
export const DEFAULT_ACCENT = '#a78bfa'

/** Quick picks in Settings; the colour input covers everything else. */
/** The default before 1.0; prefs saved back then carry it (see loadPrefs). */
export const OLD_DEFAULT_ACCENT = '#ff4b1f'
export const ACCENTS = [DEFAULT_ACCENT, OLD_DEFAULT_ACCENT, '#ffb000', '#a3e635', '#22d3a6', '#38bdf8', '#f472b6'] as const

type Accent = (typeof ACCENTS)[number]

/** What each quick pick is called, for whoever cannot see it. By colour, never by its place in the row. */
export const ACCENT_NAMES: Record<Accent, { es: string; en: string }> = {
  '#a78bfa': { es: 'Violeta', en: 'Violet' },
  '#ff4b1f': { es: 'Naranja', en: 'Orange' },
  '#ffb000': { es: 'Ámbar', en: 'Amber' },
  '#a3e635': { es: 'Lima', en: 'Lime' },
  '#22d3a6': { es: 'Turquesa', en: 'Turquoise' },
  '#38bdf8': { es: 'Cielo', en: 'Sky' },
  '#f472b6': { es: 'Rosa', en: 'Pink' },
}

export const isHex = (x: unknown): x is string => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x)

/** Channels in 0..1, in the form the shader wants. */
export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

/** Text colour for things sitting on the accent: dark on light colours, light on dark ones. */
export function onAccent(hex: string): '#0b0b0b' | '#ecebe6' {
  const [r, g, b] = hexToRgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  // 0.18 is where black and white text have the same WCAG contrast
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#0b0b0b' : '#ecebe6'
}
