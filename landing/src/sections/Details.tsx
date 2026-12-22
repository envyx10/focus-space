import { useEffect, useRef, useState } from 'react'
import { Split } from '~/ui/Split'
import { tr } from '~/i18n'

// The app's shortcuts (src/features/settings/options.ts): never fired while typing or with a modifier held.
const SPACE = tr('Espacio', 'Space')
const KEYS: Record<string, [name: string, what: string]> = {
  [SPACE]: tr(['Inicia o pausa', 'El temporizador, sin buscar el botón.'], ['Start or pause', 'The timer, without looking for the button.']),
  N: tr(['Nueva tarea', 'Escribe y sigue con lo tuyo.'], ['New task', 'Write it down and carry on.']),
  D: tr(['Pizarra', 'La de la tarea que tienes entre manos.'], ['Whiteboard', 'The one of the task at hand.']),
  M: tr(['Silencio', 'Todo a la vez, y otra vez para que vuelva.'], ['Mute', 'Everything at once, and again to bring it back.']),
  C: tr(['Modo calma', 'La esfera y el grano se apartan.'], ['Calm mode', 'The sphere and the grain step aside.']),
  F: tr(['Modo focus', 'Solo el reloj y tus tareas. Esc para salir.'], ['Focus mode', 'Only the clock and your tasks. Esc to leave.']),
  '?': tr(['Ajustes', 'Abre y cierra el panel.'], ['Settings', 'Opens and closes the panel.']),
}
/** The board they are drawn on: the letters of each language's, with "?" at the end of the first row. */
const ROWS = [[...'QWERTYUIOP?'], [...tr('ASDFGHJKLÑ', 'ASDFGHJKL;')], [...'ZXCVBNM,.-'], [SPACE]]

const NOTES = [
  [tr('A prueba de recargas', 'Reload-proof'), tr('La fase en marcha se guarda con su hora de fin. Cerrar la pestaña o la app no la pierde y en segundo plano no se desfasa.', 'The phase under way is saved with its end time. Closing the tab or the app does not lose it, and it does not drift in the background.')],
  [tr('Respira en los descansos', 'Breathe in the breaks'), tr('Una invitación discreta a una guía de respiración, con cinco técnicas para elegir. La esfera se llena y se vacía contigo.', 'A quiet invitation to a breathing guide, with five techniques to choose from. The sphere fills and empties with you.')],
  [tr('65.536 partículas', '65,536 particles'), tr('Detrás del reloj (32.400 en móviles y en equipos de 4 núcleos o menos), simuladas en la GPU. Siguen cada sonido de tu mezcla.', 'Behind the clock (32,400 on phones and on computers with 4 cores or fewer), simulated on the GPU. They follow every sound in your mix.')],
  [tr('Sin cuenta, sin rastro', 'No account, no trace'), tr('Funciona al momento y guarda en tu navegador o en tu equipo; la cuenta, en la web, solo añade sincronización. Sin seguimiento y sin más cookie propia que la de tu sesión, si entras; las visitas solo se cuentan de forma anónima.', 'It works right away and saves in your browser or on your computer; the account, on the web, only adds syncing. No tracking, and no cookie of our own but your session’s, if you sign in; visits are only counted anonymously.')],
  [tr('Accesible', 'Accessible'), tr('Roles y etiquetas reales, deslizadores con teclado y un temporizador legible por lectores de pantalla.', 'Real roles and labels, sliders that work with the keyboard and a timer screen readers can read.')],
  [tr('Español e inglés', 'Spanish and English'), tr('Empieza en el idioma de tu navegador y lo recuerda. Código a la vista en GitHub, sonidos CC0.', 'It starts in your browser\'s language and remembers it. The code is on GitHub for anyone to read; the sounds are CC0.')],
]

const typing = (t: EventTarget | null) => t instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)

export default function Details() {
  const [lit, setLit] = useState('F')
  const root = useRef<HTMLElement>(null)
  const visible = useRef(false)

  // While this chapter is on screen, pressing a shortcut lights its key (and does nothing else here).
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => (visible.current = e.isIntersecting), { threshold: 0.2 })
    if (root.current) io.observe(root.current)
    const onKey = (e: KeyboardEvent) => {
      if (!visible.current || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return
      const key = e.key === ' ' ? SPACE : e.key.toUpperCase()
      if (key in KEYS) setLit(key)
    }
    addEventListener('keydown', onKey)
    return () => {
      io.disconnect()
      removeEventListener('keydown', onKey)
    }
  }, [])

  return (
    <section ref={root} id="details" className="details" data-scene="details" aria-labelledby="details-title">
      <div className="details__head stack">
        <p className="lbl" data-reveal>
          {tr('[ 06 ] Los detalles', '[ 06 ] The details')}
        </p>
        <Split as="h2" id="details-title" text={tr('Hecha para concentrarse.', 'Made for focusing.')} className="h-xl" />
      </div>

      {/* the app's keys on a whole keyboard: pressing one, there or here, says beside it what it does */}
      <div className="keys" data-reveal>
        <div className="board" role="group" aria-label={tr('Atajos de teclado', 'Keyboard shortcuts')}>
          {ROWS.map((row, i) => (
            <div key={i} className="board__row">
              {row.map((k) =>
                k in KEYS ? (
                  <button key={k} type="button" className={`bkey bkey--on${lit === k ? ' is-lit' : ''}`} aria-label={`${k}: ${KEYS[k][0]}`} aria-pressed={lit === k} onMouseEnter={() => setLit(k)} onFocus={() => setLit(k)} onClick={() => setLit(k)}>
                    {k}
                  </button>
                ) : (
                  <span key={k} className="bkey" aria-hidden="true">
                    {k}
                  </span>
                ),
              )}
            </div>
          ))}
        </div>
        <div className="keys__what">
          <p className="keys__name" aria-live="polite">
            {KEYS[lit][0]}
          </p>
          <p className="keys__does">{KEYS[lit][1]}</p>
          <p className="keys__hint" />
        </div>
      </div>

      <ol className="notes">
        {NOTES.map(([t, b], i) => (
          <li key={t} className="note" data-reveal>
            <span className="lbl">
              <b>{String(i + 1).padStart(2, '0')}</b> — {t}
            </span>
            <p className="body">{b}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
