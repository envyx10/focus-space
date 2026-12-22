import { useEffect, useRef, useState } from 'react'
import { Split } from '~/ui/Split'

// The app's shortcuts (src/features/settings/options.ts): never fired while typing or with a modifier held.
const KEYS: Record<string, [name: string, what: string]> = {
  Espacio: ['Inicia o pausa', 'El temporizador, sin buscar el botón.'],
  N: ['Nueva tarea', 'Escribe y sigue con lo tuyo.'],
  D: ['Pizarra', 'La de la tarea que tienes entre manos.'],
  M: ['Silencio', 'Todo a la vez, y otra vez para que vuelva.'],
  C: ['Modo calma', 'La esfera y el grano se apartan.'],
  F: ['Modo focus', 'Solo el reloj y tus tareas. Esc para salir.'],
  '?': ['Ajustes', 'Abre y cierra el panel.'],
}
/** The board they are drawn on: Spanish letters, with "?" at the end of the first row. */
const ROWS = [[...'QWERTYUIOP?'], [...'ASDFGHJKLÑ'], [...'ZXCVBNM,.-'], ['Espacio']]

const NOTES = [
  ['A prueba de recargas', 'La fase en marcha se guarda con su hora de fin. Cerrar la pestaña o la app no la pierde y en segundo plano no se desfasa.'],
  ['Respira en los descansos', 'Una invitación discreta a una guía de respiración, con cinco técnicas para elegir. La esfera se llena y se vacía contigo.'],
  ['65.536 partículas', 'Detrás del reloj (32.400 en móviles y en equipos de 4 núcleos o menos), simuladas en la GPU. Siguen cada sonido de tu mezcla.'],
  ['Sin cuenta, sin rastro', 'Funciona al momento y guarda en tu navegador o en tu equipo; la cuenta, en la web, solo añade sincronización. Sin seguimiento y sin más cookie propia que la de tu sesión, si entras; las visitas solo se cuentan de forma anónima.'],
  ['Accesible', 'Roles y etiquetas reales, deslizadores con teclado y un temporizador legible por lectores de pantalla.'],
  ['Español e inglés', 'Empieza en el idioma de tu navegador y lo recuerda. Código a la vista en GitHub, sonidos CC0.'],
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
      const key = e.key === ' ' ? 'Espacio' : e.key.toUpperCase()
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
          [ 06 ] Los detalles
        </p>
        <Split as="h2" id="details-title" text="Hecha para concentrarse." className="h-xl" />
      </div>

      {/* the app's keys on a whole keyboard: pressing one, there or here, says beside it what it does */}
      <div className="keys" data-reveal>
        <div className="board" role="group" aria-label="Atajos de teclado">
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
