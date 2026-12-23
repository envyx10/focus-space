import { useLayoutEffect, useRef } from 'react'
import { APP_URL, DESKTOP, OFFER, PRIVACY_URL, REPO_URL } from '~/config'
import { gsap, MOTION } from '~/motion/gsap'
import { LANG, setLang, tr } from '~/i18n'

/** The close: the name, set as large and heavy as the screen allows, and the way in. */
export default function Enter() {
  const root = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const mm = gsap.matchMedia()
    mm.add(MOTION, () => {
      const q = gsap.utils.selector(root)
      gsap
        .timeline({ scrollTrigger: { trigger: q('.mark')[0], start: 'top 85%', once: true } })
        .fromTo(q('.mark__word'), { clipPath: 'inset(-0.25em 100% -0.25em -0.3em)' }, { clipPath: 'inset(-0.25em -0.3em -0.25em -0.3em)', duration: 0.9, stagger: 0.12, ease: 'power4.inOut' })
        .from(q('.mark__slash'), { scaleY: 0, duration: 1, ease: 'expo.inOut' }, 0.2)
    })
    return () => mm.revert()
  }, [])

  return (
    <section ref={root} id="enter" className="enter" data-scene="enter" aria-labelledby="enter-title">
      <h2 id="enter-title" className="mark" aria-label="Focus/Space">
        <span className="mark__word" aria-hidden="true">
          <span>Focus</span>
        </span>
        <span className="mark__slash" aria-hidden="true" />
        <span className="mark__word" aria-hidden="true">
          <span>Space</span>
        </span>
      </h2>

      <div className="enter__row">
        <div className="stack">
          <p className="lbl" data-reveal>
            {tr('[ 08 ] Entra', '[ 08 ] Come in')}
          </p>
          <p className="h-l" data-reveal>
            {tr(<>Entra en <em>tu espacio.</em></>, <>Come into <em>your space.</em></>)}
          </p>
          <p className="body" data-reveal>
            {tr('Sin cuenta. En una pestaña, sin instalar nada', 'No account. In a tab, with nothing to install')}
            {DESKTOP && tr(', o en tu escritorio si la quieres siempre a mano', ', or on your desktop if you want it always at hand')}.
          </p>
        </div>
        <div className="enter__actions" data-reveal>
          <a className="box box--solid" href={APP_URL}>
            <span className="tri" aria-hidden="true" /> {tr('Abrir Focus/Space', 'Open Focus/Space')}
          </a>
          {OFFER && (
            <a className="box" href={OFFER.url}>
              {tr('Descargar para', 'Download for')} {OFFER.system}
            </a>
          )}
        </div>
      </div>

      <footer className="footer">
        <div className="footer__cell footer__id">
          <p className="footer__mark">
            FOCUS<span className="accent">/</span>SPACE
          </p>
          <p className="body">
            {tr('Una sala tranquila para concentrarte, en una pestaña', 'A quiet room to focus in, right in a tab')}
            {DESKTOP && tr(' o en tu escritorio', ' or on your desktop')}. {tr('Hecha para sesiones largas.', 'Made for long sessions.')}
          </p>
        </div>
        <div className="footer__cell">
          <p className="lbl">{tr('[ Entrar ]', '[ Come in ]')}</p>
          <ul className="footer__list">
            <li>
              <a className="link" href={APP_URL}>
                {tr('Abrir la app ↗', 'Open the app ↗')}
              </a>
            </li>
            <li>
              <a className="link" href="#desktop">
                {tr('App de escritorio', 'Desktop app')}
                {!DESKTOP && tr(' (pronto)', ' (soon)')}
              </a>
            </li>
            <li>
              <a className="link" href={REPO_URL}>
                {tr('Código en GitHub ↗', 'Code on GitHub ↗')}
              </a>
            </li>
            <li>
              <a className="link" href={`${REPO_URL}/issues`}>
                {tr('Ideas y errores ↗', 'Ideas and bugs ↗')}
              </a>
            </li>
          </ul>
        </div>
        <div className="footer__cell">
          <p className="lbl">{tr('[ Hecha con ]', '[ Made with ]')}</p>
          <ul className="footer__list">
            <li>React · Three.js + GLSL</li>
            <li>Web Audio API · Tauri</li>
            <li>{tr('Sonidos CC0 de Freesound', 'CC0 sounds from Freesound')}</li>
          </ul>
        </div>
        <div className="footer__cell">
          <p className="lbl">{tr('[ Tus datos ]', '[ Your data ]')}</p>
          <ul className="footer__list">
            <li>{tr('Sin anuncios ni seguimiento', 'No ads, no tracking')}</li>
            <li>{tr('Visitas contadas de forma anónima', 'Visits counted anonymously')}</li>
            <li>{tr('Tus datos, en tu navegador o en tu equipo', 'Your data, in your browser or on your computer')}</li>
            <li>
              <a className="link" href={PRIVACY_URL}>
                {tr('Privacidad ↗', 'Privacy ↗')}
              </a>
            </li>
            <li>
              <button type="button" className="link footer__lang" lang={tr('en', 'es')} onClick={() => setLang(LANG === 'es' ? 'en' : 'es')}>
                {tr('View in English', 'Ver en español')}
              </button>
            </li>
          </ul>
        </div>
        <div className="footer__base lbl">
          <span>© 2026 Pablo Gil Diaz</span>
          <a className="link" href={`${REPO_URL}/blob/main/LICENSE`}>
            {tr('Licencia del código', 'Code license')}
          </a>
          <a className="link" href="#top">
            {tr('Volver arriba ↑', 'Back to the top ↑')}
          </a>
        </div>
      </footer>
    </section>
  )
}
