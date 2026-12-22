import { useEffect, useRef, useState } from 'react'
import { breathAt, EXHALE_MS, INHALE_MS, type Breath } from '@/features/break/breath'
import { field } from '~/field/scenes'
import { tr } from '~/i18n'

// The app's own reasons (src/i18n/locales/es/settings.ts, break.why.*), shortened.
const WHY = [
  [tr('Unas 6 por minuto', 'About 6 a minute'), tr('A este ritmo, respiración y pulso entran en sintonía y aumenta la variabilidad del ritmo cardíaco.', 'At this pace breathing and heartbeat fall into step and heart rate variability rises.')],
  [tr('Soltar más largo que tomar', 'Out longer than in'), tr('Al espirar, el corazón se ralentiza un poco. Alargar la salida, 6 s frente a 4, potencia ese freno.', 'Breathing out, the heart slows a little. A longer out-breath, 6 s against 4, strengthens that brake.')],
  [tr('Por la nariz, fuera por la boca', 'In through the nose, out through the mouth'), tr('La nariz obliga a ir despacio; soltar con los labios entreabiertos alarga la salida sin esfuerzo.', 'The nose makes you go slowly; letting go through parted lips lengthens the out-breath without effort.')],
]

/**
 * The breathing guide the app offers in a break, running on the app's own clock (breath.ts: 4 s in, 6 s out).
 * While it runs, the sphere behind swells and empties with each breath, as it does in the app.
 */
export default function Breathe() {
  const [b, setB] = useState<Breath | null>(null)
  const started = useRef(0)
  const running = b !== null

  useEffect(() => {
    if (!running) return
    let raf = 0
    // the button can be pressed before the chapter reaches the middle of the screen: only leaving it ends the guide
    let seen = false
    const tick = (now: number) => {
      // leaving the chapter ends the guide: the sphere goes back to its size elsewhere
      if (field.scene === 'breathe') seen = true
      else if (seen) {
        field.breath = null
        return setB(null)
      }
      const next = breathAt(now - started.current)
      field.breath = next.size
      setB((cur) => (cur === null || (cur.phase === next.phase && cur.left === next.left && cur.count === next.count) ? cur : next))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [running])

  useEffect(
    () => () => {
      field.breath = null
    },
    [],
  )

  const toggle = () => {
    if (b) {
      setB(null)
      field.breath = null
      return
    }
    started.current = performance.now()
    setB(breathAt(0))
  }

  return (
    <section id="breathe" className="breathe" data-scene="breathe" aria-labelledby="breathe-title">
      <div className="stack breathe__copy">
        <p className="lbl" data-reveal>
          {tr('[ 04 ] Respira', '[ 04 ] Breathe')}
        </p>
        <h2 id="breathe-title" className="h-l" data-reveal>
          {tr(<>Un respiro entre bloques. <em>Seis por minuto.</em></>, <>A breather between blocks. <em>Six a minute.</em></>)}
        </h2>
        <p className="body" data-reveal>
          {tr('En los descansos, la app te invita a una guía de respiración: con el abdomen, unas seis veces por minuto. La esfera se llena y se vacía contigo. Pruébala aquí.', 'In the breaks the app invites you to a breathing guide: from the belly, about six times a minute. The sphere fills and empties with you. Try it here.')}
        </p>
        <div className="breathe__ctl" data-reveal>
          <button type="button" className={`box${b ? '' : ' box--solid'}`} onClick={toggle} aria-pressed={!!b}>
            {b ? tr('Parar', 'Stop') : tr('Respirar', 'Breathe')}
          </button>
          <p className="breathe__now" aria-live="polite">
            {b ? (
              <>
                <span className="breathe__phase">{b.phase === 'in' ? tr('Inspira', 'Breathe in') : tr('Suelta', 'Let go')}</span>
                {/* the countdown changes every second: kept out of the live region so screen readers hear only the phase */}
                <span className="breathe__left" aria-hidden="true">
                  {b.left}
                </span>
                <span className="lbl">
                  {b.phase === 'in' ? tr('por la nariz', 'through the nose') : tr('despacio, por la boca', 'slowly, through the mouth')} · {b.count} {tr('respiraciones', 'breaths')}
                </span>
              </>
            ) : (
              <span className="lbl">
                {tr(`Inspira ${INHALE_MS / 1000} s · suelta ${EXHALE_MS / 1000} s · 2 a 5 minutos bastan`, `In ${INHALE_MS / 1000} s · out ${EXHALE_MS / 1000} s · 2 to 5 minutes are enough`)}
              </span>
            )}
          </p>
        </div>
      </div>

      <ol className="why">
        {WHY.map(([t, d]) => (
          <li key={t} data-reveal>
            <h3 className="h-s">{t}</h3>
            <p className="body">{d}</p>
          </li>
        ))}
      </ol>
      <p className="breathe__note lbl" data-reveal>
        {tr('Un ejercicio de relajación, no un tratamiento médico. Si te mareas, vuelve a tu ritmo.', 'A relaxation exercise, not medical treatment. If you feel dizzy, go back to your own pace.')}
      </p>
    </section>
  )
}
