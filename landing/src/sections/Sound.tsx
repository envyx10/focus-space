import { useState } from 'react'
import { CHANNELS } from '@/features/audio/channels'
import { STATIONS, stationGroup, stepStation } from '@/features/lofi/useYouTubeLofi'
import { MAX_SCENES } from '@/features/prefs/prefs'

// The mix in the app's own screenshots: rain at the window, fire in the hearth, the blue-switch keyboard.
const MIX: [string, string, number][] = [
  ['Lluvia', 'Ventana', 45],
  ['Fuego', 'Chimenea', 20],
  ['Café', 'Cafetería', 0],
  ['Viento', 'Bosque', 0],
  ['Teclado', 'Cherry azul', 30],
]

const VARIANTS = CHANNELS.reduce((n, c) => n + c.variants.length, 0)

/**
 * The app's lofi radio block, as the app draws it (src/features/lofi/LofiBlock.tsx): the state, the station switch
 * (its real stations, in its order), the title set large, the volume. Nothing plays here: the page loads no YouTube,
 * so it stays "en pausa", but the switch walks through the real list.
 */
function Radio() {
  const [i, setI] = useState(0)
  const st = STATIONS[i]
  const { pos, count } = stationGroup(i)
  return (
    <div className="radio">
      <div className="radio__row">
        <span className="radio__live">Radio — en directo</span>
        <span className="radio__state">
          En pausa
          <span className="radio__step">
            <button type="button" aria-label="Emisora anterior" onClick={() => setI(stepStation(i, -1))}>
              ‹
            </button>
            <button type="button" aria-label={`Cambiar de emisora. Ahora: ${st.name}`} onClick={() => setI(stepStation(i, 1))}>
              Emisora {pos + 1}/{count} <span aria-hidden="true">›</span>
            </button>
          </span>
        </span>
      </div>
      <div className="radio__main">
      <p className="radio__title" aria-live="polite">
        {st.title.split('\n').map((line, k) => (
          <span key={line}>
            {k > 0 && <br />}
            {line}
          </span>
        ))}
      </p>
      <p className="radio__note">Su vídeo de YouTube queda a la vista mientras suena.</p>
      </div>
      <div className="radio__vol">
        <span>Vol 60</span>
        <i>
          <b />
        </i>
      </div>
    </div>
  )
}

/** The mixer strip and the radio, piece 3 of the walk. `state` is its place in the walk (lit, seen, ahead). */
export default function Sound({ state }: { state: string }) {
  return (
        <div className={`fz fz--sound${state}`} data-step="f-sound" data-reveal>
          <div className="mixhead">
            <p className="lbl">{'>>> Sonido'}</p>
            <h3 className="h-s">
              Tu propio fondo, <em>mezclado a mano.</em>
            </h3>
            <p className="body">
              {CHANNELS.length} canales, {VARIANTS} variantes. Guarda {MAX_SCENES} mezclas o compártelas con un enlace.
            </p>
          </div>
          <ul className="mix">
            {MIX.map(([name, variant, v]) => (
              <li key={name} className={v ? 'is-on' : undefined}>
                <span className="mix__name">
                  {name} <span className="lbl">{variant}</span>
                </span>
                <b>{String(v).padStart(2, '0')}</b>
                <i style={{ transform: `scaleX(${v / 100})` }} />
              </li>
            ))}
          </ul>
          <Radio />
        </div>
  )
}
