import { useEffect, useState } from 'react'
import { PRESETS } from '@/features/settings/options'
import { DEFAULT_CONFIG } from '@/features/timer/timer'
import { tr } from '~/i18n'

const MIN = 60_000
const EVERY = DEFAULT_CONFIG.longEvery // a long break after every 4 focus blocks, as in the app

type Block = { kind: 'work' | 'short' | 'long'; min: number; at: number }

/** One full Pomodoro cycle with the app's own presets: four focus blocks, three short breaks, one long. */
function cycle(i: number): Block[] {
  const { work, short, long } = PRESETS[i].cfg
  const out: Block[] = []
  let at = 0
  const add = (kind: Block['kind'], ms: number) => {
    out.push({ kind, min: ms / MIN, at })
    at += ms / MIN
  }
  for (let k = 1; k <= EVERY; k++) {
    add('work', work)
    if (k === EVERY) add('long', long)
    else add('short', short)
  }
  return out
}

const hm = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`)

/** The hour on the visitor's own clock, `min` minutes after `from`. */
const clock = (from: number, min: number) => new Date(from + min * MIN).toLocaleTimeString(tr('es-ES', 'en-GB'), { hour: '2-digit', minute: '2-digit' })
/** "at 14:05"; in Spanish "a las 14:05", but "a la 01:05". */
const atClock = (time: string) => `${tr(time.startsWith('01') ? 'a la' : 'a las', 'at')} ${time}`

/** The time, kept to the minute. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000)
    return () => clearInterval(id)
  }, [])
  return now
}

/** The rhythm of a session, drawn to scale from the hour it is: pick one of the app's presets and the cycle redraws itself. */
export default function Rhythm() {
  const [p, setP] = useState(0)
  const now = useNow()
  const blocks = cycle(p)
  const total = blocks.reduce((a, b) => a + b.min, 0)
  const focus = blocks.filter((b) => b.kind === 'work').reduce((a, b) => a + b.min, 0)

  return (
    <section id="rhythm" className="rhythm" data-scene="rhythm" aria-labelledby="rhythm-title">
      <div className="rhythm__head">
        <div className="stack">
          <p className="lbl" data-reveal>
            {tr('[ 03 ] El ritmo', '[ 03 ] The rhythm')}
          </p>
          <h2 id="rhythm-title" className="h-xl" data-reveal>
            {tr(<>Trabaja en bloques. <em>Descansa a tiempo.</em></>, <>Work in blocks. <em>Rest on time.</em></>)}
          </h2>
        </div>
        <div className="stack rhythm__pick" data-reveal>
          <p className="body">
            {tr('Un ciclo Pomodoro completo, a escala: cuatro bloques de foco y un descanso largo al final. Elige un ritmo de la app y míralo cambiar.', 'A whole Pomodoro cycle, to scale: four focus blocks and a long break at the end. Pick one of the app\'s rhythms and watch it change.')}
          </p>
          <div className="seg" role="radiogroup" aria-label={tr('Ritmo', 'Rhythm')}>
            {PRESETS.map((x, i) => (
              <button key={x.label} type="button" role="radio" aria-checked={p === i} className="seg__btn" onClick={() => setP(i)}>
                {x.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <ol className="cycle" data-reveal aria-label={`${tr('Ciclo de', 'Cycle of')} ${hm(total)}: ${blocks.map((b) => `${b.min} min ${b.kind === 'work' ? tr('de foco', 'of focus') : tr('de descanso', 'of rest')}`).join(', ')}`}>
        {blocks.map((b, i) => (
          <li key={i} className={`cycle__b cycle__b--${b.kind}`} style={{ flexGrow: b.min }} aria-hidden="true">
            <span className="cycle__min">{b.min}</span>
            <span className="cycle__bar" />
            {b.kind !== 'short' && (
              <span className="cycle__at">
                <span>{clock(now, b.at)}</span>
                <span className="cycle__kind">{b.kind === 'work' ? tr('Foco', 'Focus') : tr('Descanso largo', 'Long break')}</span>
              </span>
            )}
          </li>
        ))}
      </ol>

      <p className="cycle__sum" data-reveal>
        {tr(<>Si empiezas ahora, terminas {atClock(clock(now, total))}. <em>{hm(focus)} de foco y {hm(total - focus)} de descanso.</em></>, <>Start now and you finish {atClock(clock(now, total))}. <em>{hm(focus)} of focus and {hm(total - focus)} of rest.</em></>)}
      </p>
    </section>
  )
}
