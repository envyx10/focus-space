import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { ACCENTS } from '@/features/prefs/accent'
import { ACCENT_NAMES, setAccent, useAccent } from '~/accent'
import { field, type SceneId } from '~/field/scenes'
import Sound from './Sound'
import { tr } from '~/i18n'

/** The six pieces, in the order the scroll lights them, with their short name for the step bar. */
const STEPS: SceneId[] = ['f-timer', 'f-tasks', 'f-sound', 'f-focus', 'f-personal', 'f-mobile']
const NAMES = tr(['Reloj', 'Tareas', 'Sonido', 'Focus', 'Color', 'Móvil'], ['Clock', 'Tasks', 'Sound', 'Focus', 'Color', 'Phone'])
// keep in step with styles/walk.css: below this height the room does not fit one screen and flows instead
const WALK = '(min-width: 1101px) and (min-height: 820px)'

/** Which step the walk is on (-1 before it starts), so each piece knows whether it is lit, seen or still to come. */
const Walk = createContext(-1)
function useStepClass(step: SceneId): string {
  const at = useContext(Walk)
  const i = STEPS.indexOf(step)
  return i === at ? ' is-on' : at > i ? ' is-past' : ' is-ahead'
}

/** Scrolls so a step's marker crosses the middle of the screen, which is what lights it. */
function goTo(i: number) {
  const mark = document.querySelectorAll<HTMLElement>('.features__mark')[i]
  if (!mark) return
  const y = mark.getBoundingClientRect().top + scrollY - innerHeight / 2
  scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

/**
 * The guided walk through the room: a step bar in the header (click to jump) and a reticle that slides from
 * piece to piece, so nobody misses that the scroll is showing them around.
 */
function useWalk(scene: SceneId, room: RefObject<HTMLDivElement | null>) {
  const [frame, setFrame] = useState<CSSProperties | null>(null)
  const at = STEPS.indexOf(scene)
  useLayoutEffect(() => {
    const measure = () => {
      const el = room.current?.querySelector<HTMLElement>(`[data-step='${scene}']`)
      if (!el || !room.current || !matchMedia(WALK).matches) return setFrame(null)
      const r = el.getBoundingClientRect()
      const o = room.current.getBoundingClientRect()
      // the lit piece may still be sliding in from is-ahead: take out its current shift so the frame goes straight
      // to where the piece settles
      const { m41: dx, m42: dy } = new DOMMatrixReadOnly(getComputedStyle(el).transform)
      const pad = 18
      // the frame never leaves the room: a piece set against an edge gets a tighter frame on that side
      const left = Math.max(2, r.left - dx - o.left - pad)
      const top = Math.max(2, r.top - dy - o.top - pad)
      const right = Math.min(o.width - 2, r.right - dx - o.left + pad)
      const bottom = Math.min(o.height - 2, r.bottom - dy - o.top + pad)
      setFrame({ left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) })
    }
    measure()
    addEventListener('resize', measure)
    return () => removeEventListener('resize', measure)
  }, [scene, room])
  return { at, frame }
}

type Mode = 'hora' | 'pomodoro' | 'libre'
const MODES: Record<Mode, string> = {
  hora: tr('La hora local, legible desde el otro lado de la habitación.', 'The local time, readable from across the room.'),
  pomodoro: tr('25 / 5 con un descanso largo cada 4, o 50 / 10, 90 / 20 y tus propias duraciones. Si cierras la app, el bloque en marcha cuenta y el siguiente te espera.', '25 / 5 with a long break every 4, or 50 / 10, 90 / 20 and your own lengths. Close the app and the block under way still counts; the next one waits for you.'),
  libre: tr('Una cuenta atrás sencilla, de 1 a 240 minutos.', 'A simple countdown, from 1 to 240 minutes.'),
}
const MODE_NAMES: Record<Mode, string> = tr({ hora: 'hora', pomodoro: 'pomodoro', libre: 'libre' }, { hora: 'clock', pomodoro: 'pomodoro', libre: 'free' })

function useNow(on: boolean) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    if (!on) return
    const id = setInterval(() => setNow(new Date()), 10_000)
    return () => clearInterval(id)
  }, [on])
  return now
}

/** The app's clock, at the centre of the room, over the sphere: three modes, switchable. */
function Clock() {
  const state = useStepClass('f-timer')
  const [mode, setMode] = useState<Mode>('pomodoro')
  const now = useNow(mode === 'hora')
  const [a, b] = mode === 'hora' ? [now.getHours(), now.getMinutes()].map((n) => String(n).padStart(2, '0')) : mode === 'pomodoro' ? ['25', '00'] : ['45', '00']
  return (
    <div className={`fz fz--timer${state}`} data-step="f-timer" data-reveal>
      <p className="lbl">{tr('>>> Temporizador', '>>> Timer')}</p>
      <p className="clock" aria-label={`${a}:${b}`}>
        <span>{a}</span>
        <span className="clock__colon" aria-hidden="true">
          :
        </span>
        <span className="clock__dim">{b}</span>
      </p>
      <div className="seg" role="radiogroup" aria-label={tr('Modo del reloj', 'Clock mode')}>
        {(Object.keys(MODES) as Mode[]).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} className="seg__btn" onClick={() => setMode(m)}>
            {MODE_NAMES[m]}
          </button>
        ))}
      </div>
      <p className="body clock__note" aria-live="polite">
        {MODES[mode]}
      </p>
    </div>
  )
}

const typing = (t: EventTarget | null) => t instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)

/** Press F, as in the app: everything on the page steps back and only the sphere remains. Esc brings it back. */
function FocusKey() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    document.documentElement.classList.toggle('is-focus', on)
  }, [on])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return
      if (e.key === 'Escape') setOn(false)
      else if ((e.key === 'f' || e.key === 'F') && field.scene.startsWith('f-')) setOn((x) => !x)
    }
    const onScroll = () => !field.scene.startsWith('f-') && setOn(false)
    addEventListener('keydown', onKey)
    addEventListener('scroll', onScroll, { passive: true })
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('scroll', onScroll)
      document.documentElement.classList.remove('is-focus')
    }
  }, [])
  return (
    <button type="button" className="fkey" aria-pressed={on} onClick={() => setOn((x) => !x)}>
      <kbd>F</kbd>
      <span className="lbl">{on ? tr('Esc · volver', 'Esc · back') : tr('Pulsa F', 'Press F')}</span>
    </button>
  )
}

function Accents() {
  const accent = useAccent()
  return (
    <div className="dots" role="radiogroup" aria-label={tr('Color de resalte', 'Accent color')}>
      {ACCENTS.map((hex, i) => (
        <button key={hex} type="button" role="radio" aria-checked={accent === hex} aria-label={ACCENT_NAMES[i]} className="dot" style={{ background: hex }} onClick={() => setAccent(hex)} />
      ))}
    </div>
  )
}

function Piece({ step, label, title, children }: { step: SceneId; label: string; title: ReactNode; children: ReactNode }) {
  const state = useStepClass(step)
  return (
    <div className={`fz fz--${step.slice(2)}${state}`} data-step={step} data-reveal>
      <p className="lbl">{`>>> ${label}`}</p>
      <h3 className="h-s">{title}</h3>
      {children}
    </div>
  )
}

/**
 * Chapter 04 is the app's one screen, laid out the way the app lays it out: tasks on the left, the clock over
 * the sphere in the middle, the mixer along the bottom, the rest on the right. It holds still while you
 * scroll, and the scroll lights one piece at a time (invisible markers behind it set the scene).
 */
export default function Features({ scene }: { scene: SceneId }) {
  const room = useRef<HTMLDivElement>(null)
  const { at, frame } = useWalk(scene, room)
  return (
    <section id="features" className="features" aria-labelledby="features-title">
      <Walk.Provider value={at}>
      {STEPS.map((s, i) => (
        <span key={s} className="features__mark" data-scene={s} style={{ top: `calc(50vh + ${i} * var(--step))` }} aria-hidden="true" />
      ))}
      <div className="room" ref={room}>
        <header className="room__head">
          <div className="stack">
            <p className="lbl">{tr('[ 02 ] Todo en su sitio', '[ 02 ] Everything in its place')}</p>
            <h2 id="features-title" className="h-l">
              {tr(<>Una sola <em>pantalla.</em></>, <>A single <em>screen.</em></>)}
            </h2>
          </div>
          <nav className="walk" aria-label={tr('Recorrido por la pantalla', 'A walk around the screen')}>
            <p className="lbl walk__now" aria-live="polite">
              {at >= 0 ? (
                <>
                  {tr('Paso', 'Step')} <b>{String(at + 1).padStart(2, '0')}</b> / 06 · {NAMES[at]} <span className="walk__hint">{tr('· desplaza ↓', '· scroll ↓')}</span>
                </>
              ) : (
                <>{tr('Desplaza ↓ para recorrer la pantalla', 'Scroll ↓ to walk around the screen')}</>
              )}
            </p>
            <ol className="walk__steps">
              {NAMES.map((n, i) => (
                <li key={n}>
                  <button type="button" className={i === at ? 'is-on' : i < at ? 'is-past' : undefined} aria-current={i === at ? 'step' : undefined} onClick={() => goTo(i)}>
                    <span className="lbl">{String(i + 1).padStart(2, '0')}</span>
                    <span className="lbl">{n}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </header>
        {frame && (
          <div className="reticle" style={frame} aria-hidden="true">
            <span className="lbl">{`[ ${String(at + 1).padStart(2, '0')} / 06 ]`}</span>
          </div>
        )}

        <Piece step="f-tasks" label={tr('Tareas', 'Tasks')} title={tr(<>Una lista corta, <em>siempre a la vista.</em></>, <>A short list, <em>always in sight.</em></>)}>
          <ol className="tasklist">
            <li className="is-active">
              <span>
                <i className="tasklist__pri">{tr('Alta', 'High')}</i>
                {tr('Revisar pull requests', 'Review pull requests')}
              </span>
              <span className="accent">→</span>
            </li>
            <li>{tr('Bocetar el onboarding', 'Sketch the onboarding')}</li>
            <li>{tr('Planificar la semana', 'Plan the week')}</li>
            <li className="is-done">{tr('Escribir el brief', 'Write the brief')}</li>
          </ol>
          <p className="body">
            {tr(<>La tarea <b>activa</b> te acompaña bajo el reloj. Cada una guarda sus notas, su prioridad y una <b>pizarra</b> para dibujar: <kbd>D</kbd>.</>, <>The <b>active</b> task stays with you under the clock. Each one keeps its notes, its priority and a <b>whiteboard</b> to draw on: <kbd>D</kbd>.</>)}
          </p>
        </Piece>

        <Clock />

        <div className="room__side">
          <Piece step="f-focus" label={tr('Modo focus', 'Focus mode')} title={tr(<>Todo lo demás <em>desaparece.</em></>, <>Everything else <em>disappears.</em></>)}>
            <FocusKey />
            <p className="body">{tr('Quedan el reloj y tus tareas.', 'The clock and your tasks remain.')}</p>
          </Piece>
          <Piece step="f-personal" label={tr('Personalización', 'Make it yours')} title={tr(<>Haz tuya <em>la sala.</em></>, <>Make the room <em>your own.</em></>)}>
            <Accents />
            <p className="body">{tr('Siete colores o el tuyo, cinco tipografías para el reloj, tres tamaños de texto.', 'Seven colors or your own, five typefaces for the clock, three text sizes.')}</p>
          </Piece>
          <Piece step="f-mobile" label={tr('Móvil', 'Phone')} title={tr(<>También <em>en el bolsillo.</em></>, <>Also <em>in your pocket.</em></>)}>
            <p className="body">{tr('Cuatro pestañas por debajo de 1024 px. Añádela a tu pantalla de inicio.', 'Four tabs below 1024 px. Add it to your home screen.')}</p>
          </Piece>
        </div>

        <SoundPiece />
      </div>
      </Walk.Provider>
    </section>
  )
}

function SoundPiece() {
  return <Sound state={useStepClass('f-sound')} />
}
