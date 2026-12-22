import { useEffect, useState, type CSSProperties } from 'react'
import { FACE_FILES, typeface, type Typeface } from './typefaces'

/** Resolves once the face's glyphs are downloaded (or failed: never blocks). */
const loadFace = (t: Typeface): Promise<unknown> =>
  FACE_FILES[t.id]!()
    .then(() => document.fonts?.load(`${t.weight} 1em '${t.family}'`))
    .catch(() => {})

/**
 * Loads the chosen display face on demand and returns the CSS variables that apply it.
 * The previous face stays on screen until the new one is ready, so the clock never flashes the fallback
 * font with the new face's scale and tracking (the "jump" when switching).
 */
export function useTypeface(id: string): CSSProperties {
  const wanted = typeface(id)
  const [t, setT] = useState(wanted)

  useEffect(() => {
    let alive = true
    loadFace(wanted).then(() => alive && setT(wanted))
    return () => {
      alive = false
    }
  }, [wanted])

  return {
    '--display': `'${t.family}', ${t.fallback}`,
    '--display-weight': t.weight,
    '--display-style': 'normal',
    '--display-tracking': t.letterSpacing,
    '--display-scale': t.scale,
  } as CSSProperties
}
