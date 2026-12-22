import { useEffect, useRef, useState } from 'react'
import { DESKTOP } from '~/config'
import FloatTimer, { flip, useClock, type Demo } from '~/ui/FloatTimer'
import { useDrag } from '~/ui/useDrag'
import Notes from './Notes'

const SHOTS = import.meta.env.BASE_URL + 'desktop/'
/** The width the app was captured at: the notes are drawn at the same scale as the capture. */
const CAPTURE = 1280

/** The app's window: a real capture without its clock, and the clock drawn on top so it tells the same time as the rest. */
function AppWindow({ demo, open, front, onUse, onClose }: { demo: Demo; open: boolean; front: boolean; onUse: () => void; onClose: () => void }) {
  const { mm, ss } = useClock(demo)
  const running = demo.endsAt !== null
  return (
    <div className="win win--app" data-open={open || undefined} data-front={front || undefined} inert={!open} onPointerDown={onUse}>
      <div className="win__bar">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="14" height="14" />
        <span>Focus/Space</span>
        <button type="button" className="win__x" aria-label="Cerrar la ventana de muestra" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="shot">
        <img src={`${SHOTS}app-running.webp`} width="1600" height="1000" loading="lazy" alt="La app de escritorio: tareas a la izquierda, el reloj sobre la esfera de partículas y, abajo, el mezclador y la radio" />
        {!running && <img src={`${SHOTS}app-paused.webp`} width="1600" height="1000" alt="" />}
        <p className="shot__clock" aria-hidden="true">
          <span>{mm}</span>
          <span className="shot__colon">
            <i />
            <i />
          </span>
          <span className="shot__sec">{ss}</span>
        </p>
      </div>
    </div>
  )
}

/**
 * What the desktop app adds to the tab, on a small desk that works: the floating timer moves, Ctrl+Alt+P starts and
 * pauses it, and closing the window sends the app to the tray with the timer still going. One timer drives it all.
 */
export default function Desktop() {
  const root = useRef<HTMLElement>(null)
  const desk = useRef<HTMLDivElement>(null)
  const [demo, setDemo] = useState<Demo>(() => ({ endsAt: Date.now() + 24 * 60_000 + 35_000, left: 0 }))
  const [open, setOpen] = useState(true)
  const [pressed, setPressed] = useState(false)
  // The window used last is in front; the timer is always over both, as in the app.
  const [front, setFront] = useState<'app' | 'notes'>('notes')
  const notes = useDrag(desk, () => setFront('notes'))
  const timer = useDrag(desk)

  const press = () => {
    setPressed(true)
    setTimeout(() => setPressed(false), 180)
    setDemo(flip)
  }

  // The real shortcut, while the desk is on screen.
  useEffect(() => {
    let visible = false
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.2 })
    if (root.current) io.observe(root.current)
    const onKey = (e: KeyboardEvent) => {
      if (!visible || e.repeat || !e.ctrlKey || !e.altKey || e.code !== 'KeyP') return
      e.preventDefault()
      press()
    }
    addEventListener('keydown', onKey)
    return () => {
      io.disconnect()
      removeEventListener('keydown', onKey)
    }
  }, [])

  // The notes follow the app window's scale, down to where they can still be read.
  useEffect(() => {
    const el = desk.current
    const app = el?.querySelector<HTMLElement>('.win--app')
    if (!el || !app) return
    const ro = new ResizeObserver(() => el.style.setProperty('--k', String(innerWidth <= 820 ? 0.8 : Math.max(0.7, app.offsetWidth / CAPTURE))))
    ro.observe(app)
    return () => ro.disconnect()
  }, [])

  const running = demo.endsAt !== null

  return (
    <section ref={root} id="desktop" className="desktop" data-scene="desktop" aria-labelledby="desktop-title">
      <div className="desktop__head">
        <div className="stack">
          <p className="lbl" data-reveal>
            [ 05 ] En tu escritorio
          </p>
          <h2 id="desktop-title" className="h-xl" data-reveal>
            Sal de la pestaña. <em>Quédate en la sala.</em>
          </h2>
        </div>
        <p className="body" data-reveal>
          {DESKTOP ? 'La misma sala, instalada en tu equipo.' : 'Muy pronto: la misma sala, instalada en Windows o Linux.'} Se abre sin conexión y se queda a mano mientras trabajas en otra cosa. Este escritorio funciona: pruébalo.
        </p>
      </div>

      <div className="desk" ref={desk} data-reveal>
        <AppWindow demo={demo} open={open} front={front === 'app'} onUse={() => setFront('app')} onClose={() => setOpen(false)} />

        <div ref={notes.win} className="win win--notes" data-front={front === 'notes' || undefined} style={notes.style} onPointerDown={() => setFront('notes')}>
          <div className="win__bar win__bar--grip" role="group" aria-label="Ventana de notas de muestra. Muévela con las flechas." {...notes.handle}>
            <span>Notas de la tarea</span>
          </div>
          <div className="tasknotes">
            <Notes />
          </div>
        </div>

        <div ref={timer.win} className="desk__float" role="group" aria-label="Temporizador flotante de muestra. Muévelo con las flechas." style={timer.style} {...timer.handle}>
          <FloatTimer demo={demo} onToggle={() => setDemo(flip)} />
        </div>

        <div className="desk__bar">
          <button type="button" className="desk__tray" data-away={!open || undefined} aria-pressed={open} aria-label={open ? 'Focus/Space, en la bandeja' : 'Focus/Space sigue en la bandeja: volver a abrir la ventana'} onClick={() => (setOpen(true), setFront('app'))}>
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="18" height="18" />
            <span className="lbl">{open ? 'Bandeja' : running ? 'Sigue en marcha' : 'Sigue abierta'}</span>
          </button>
        </div>
      </div>

      <p className="desk__note lbl">Demostración. En la app, las notas se abren a pantalla completa, no en una ventana aparte.</p>

      <ul className="adds">
        <li data-reveal>
          <h3 className="h-s">El temporizador flota sobre todo lo demás.</h3>
          <p className="body">Una ventana pequeña, siempre encima. Es el mismo temporizador: páusalo ahí o en la sala. Arrástralo donde no estorbe.</p>
        </li>
        <li data-reveal>
          <h3 className="h-s">Un atajo, desde cualquier programa.</h3>
          <p className="body">Inicia o pausa sin cambiar de ventana. Puedes elegir otras teclas o apagarlo.</p>
          <button type="button" className="combo" data-pressed={pressed || undefined} onClick={press} aria-label={`Ctrl Alt P: ${running ? 'pausar' : 'iniciar'} el temporizador de muestra`}>
            <kbd>Ctrl</kbd>
            <kbd>Alt</kbd>
            <kbd>P</kbd>
            <span className="lbl">{running ? 'Pausar' : 'Iniciar'}</span>
          </button>
        </li>
        <li data-reveal>
          <h3 className="h-s">Cierra la ventana. La sesión sigue.</h3>
          <p className="body">La app se guarda en la bandeja, junto al reloj, y el temporizador y los sonidos continúan.</p>
          <button type="button" className="box adds__btn" onClick={() => (setOpen(!open), setFront(open ? 'notes' : 'app'))}>
            {open ? 'Cerrar la ventana' : 'Volver a abrirla'}
          </button>
        </li>
      </ul>

      {DESKTOP ? (
        <div className="get" data-reveal>
          <div className="get__os">
            <h3 className="h-s">Windows 10 y 11</h3>
            {DESKTOP.windows ? (
              <>
                <a className="box box--solid" href={DESKTOP.windows.url}>
                  Descargar · {DESKTOP.windows.size}
                </a>
                <p className="body">Beta sin firmar: Windows avisará de que no reconoce al editor.</p>
              </>
            ) : (
              <p className="body">Muy pronto.</p>
            )}
          </div>
          <div className="get__os">
            <h3 className="h-s">Linux</h3>
            {DESKTOP.appimage || DESKTOP.deb ? (
              <>
                <div className="get__two">
                  {DESKTOP.appimage && (
                    <a className="box" href={DESKTOP.appimage.url}>
                      AppImage · {DESKTOP.appimage.size}
                    </a>
                  )}
                  {DESKTOP.deb && (
                    <a className="box" href={DESKTOP.deb.url}>
                      .deb · {DESKTOP.deb.size}
                    </a>
                  )}
                </div>
                <p className="body">Todo menos la radio: YouTube no la deja sonar ahí por ahora.</p>
              </>
            ) : (
              <p className="body">Muy pronto.</p>
            )}
          </div>
          <p className="body get__note">Gratis. Sin cuenta: tus tareas se quedan en tu equipo y no se sincronizan con la web.</p>
        </div>
      ) : (
        <div className="get get--soon" data-reveal>
          <h3 className="h-s">Todavía no se puede descargar.</h3>
          <p className="body">Está en camino para Windows 10 y 11 y para Linux. Será gratis y sin cuenta. Mientras tanto, la sala entera está en la web.</p>
        </div>
      )}
    </section>
  )
}
