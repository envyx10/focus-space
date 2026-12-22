import { APP_URL, chapterOf, CHAPTERS } from '~/config'
import type { SceneId } from '~/field/scenes'
import { LANG, setLang, tr } from '~/i18n'

// The app's particle count (src/features/visual/particles.ts), worked out here so three.js stays out of the first load.
const SIDE = (navigator.hardwareConcurrency ?? 8) <= 4 || matchMedia('(pointer: coarse)').matches ? 180 : 256
const POINTS = (SIDE * SIDE).toLocaleString(tr('es-ES', 'en-US'))

/**
 * The instrument around the page, fixed in the corners: name and readings top left, the way in top right,
 * and the chapter index down the left edge.
 */
export default function Chrome({ scene }: { scene: SceneId }) {
  const at = Math.max(0, chapterOf(scene))
  const chapter = CHAPTERS[at]

  return (
    <>
      <a className="skip" href="#features">
        {tr('Saltar a las funciones', 'Skip to the features')}
      </a>
      <header className={scene === 'hero' ? 'chrome' : 'chrome is-quiet'}>
        <div className="chrome__id">
          <a href="#top" className="chrome__mark" aria-label={tr('Focus/Space, volver al inicio', 'Focus/Space, back to the top')}>
            FOCUS<span className="accent">/</span>SPACE
          </a>
          <p className="lbl" aria-hidden="true">
            {chapter.n} · {chapter.name}
            <br />
            {POINTS} {tr('partículas en la GPU', 'particles on the GPU')}
            <br />
            {tr('Una sala tranquila para concentrarte', 'A quiet room to focus in')}
          </p>
        </div>
        <nav className="chrome__nav lbl" aria-label={tr('Principal', 'Main')}>
          <a className="link" href="#features">
            {tr('Funciones', 'Features')}
          </a>
          <a className="link" href="#desktop">
            {tr('Escritorio', 'Desktop')}
          </a>
          <a className="link" href="#details">
            {tr('Detalles', 'Details')}
          </a>
          <button type="button" className="link chrome__lang" lang={tr('en', 'es')} aria-label={tr('View in English', 'Ver en español')} onClick={() => setLang(LANG === 'es' ? 'en' : 'es')}>
            {tr('EN', 'ES')}
          </button>
          <a className="link chrome__app" href={APP_URL}>
            {tr('Abrir app', 'Open the app')} <span aria-hidden="true">↗</span>
          </a>
        </nav>
      </header>

      <nav className="rail" aria-label={tr('Capítulos', 'Chapters')}>
        <ol>
          {CHAPTERS.map((c, i) => (
            <li key={c.anchor}>
              <a href={`#${c.anchor}`} className={i === at ? 'is-on' : undefined} aria-current={i === at ? 'true' : undefined}>
                <span className="rail__n">{c.n}</span>
                <span className="rail__name lbl">{c.name}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </>
  )
}
