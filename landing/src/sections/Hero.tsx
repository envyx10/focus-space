import { useLayoutEffect, useRef } from 'react'
import { ACCENTS } from '@/features/prefs/accent'
import { ACCENT_NAMES, setAccent, useAccent } from '~/accent'
import { APP_URL, DESKTOP, OFFER } from '~/config'
import { gsap, MOTION } from '~/motion/gsap'
import { tr } from '~/i18n'

export default function Hero() {
  const root = useRef<HTMLElement>(null)
  const accent = useAccent()

  useLayoutEffect(() => {
    const mm = gsap.matchMedia()
    mm.add(MOTION, () => {
      const q = gsap.utils.selector(root)
      // a dry wipe, line by line, left to right: the headline is printed, not floated in
      gsap.fromTo(q('.hero__title .line'), { clipPath: 'inset(-0.25em 100% -0.25em -0.3em)' }, { clipPath: 'inset(-0.25em -0.3em -0.25em -0.3em)', duration: 0.9, stagger: 0.14, delay: 0.25, ease: 'power4.inOut' })
      gsap.from(q('[data-in]'), { autoAlpha: 0, duration: 0.6, stagger: 0.06, delay: 0.9, ease: 'none' })
    })
    return () => mm.revert()
  }, [])

  return (
    <section ref={root} id="top" className="hero" data-scene="hero" aria-labelledby="hero-title">
      <p className="hero__hint lbl" data-in>
        {tr('La esfera real de la app · sigue al cursor', 'The app\'s own sphere · it follows the cursor')}
        <br />
        {tr('Desplaza para entrar', 'Scroll to come in')}
      </p>

      <div className="hero__copy">
        <h1 id="hero-title" className="hero__title h-xl">
          <span className="line">{tr('Una sala tranquila', 'A quiet room')}</span> <span className="line">
            {tr(<>para tu <em>atención.</em></>, <>for your <em>attention.</em></>)}
          </span>
        </h1>
        <p className="body" data-in>
          {/* each of these fills its three lines, justified to the last one (hero.css): measure before changing a word */}
          {tr(
            `Focus/Space pone tareas, un Pomodoro, sonidos ambientales y radio lofi en una sola pantalla: en una pestaña${DESKTOP ? ' del navegador o como app en tu escritorio' : ', en el ordenador o en el móvil'}. Sin cuenta, sin configurar nada.`,
            `Focus/Space brings tasks, a Pomodoro, ambient sounds and lofi radio together on ${DESKTOP ? 'a single screen: in a browser tab or as an app on your desktop' : 'one screen: in a browser tab, on your computer or your phone'}. No account, nothing to set up.`,
          )}
        </p>
        <div className="hero__actions" data-in>
          <a className="box box--solid" href={APP_URL}>
            {tr('Abrir la app', 'Open the app')} ↗
          </a>
          {OFFER && (
            <a className="box" href={OFFER.url}>
              {tr('Descargar para', 'Download for')} {OFFER.system}
            </a>
          )}
        </div>
        {OFFER && (
          <p className="lbl hero__fine" data-in>
            {OFFER.fine}
          </p>
        )}
      </div>

      <div className="hero__controls" data-in>
        <div className="ctl">
          <span className="lbl">{tr('Luz', 'Light')}</span>
          <div className="dots" role="radiogroup" aria-label={tr('Color de resalte', 'Accent color')}>
            {ACCENTS.map((hex, i) => (
              <button key={hex} type="button" role="radio" aria-checked={accent === hex} aria-label={ACCENT_NAMES[i]} className="dot" style={{ background: hex }} onClick={() => setAccent(hex)} />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
