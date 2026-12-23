import { useState } from 'react'
import { CHANNELS } from '@/features/audio/channels'
import { STATIONS, stationGroup, stepStation } from '@/features/lofi/useYouTubeLofi'
import { MAX_SCENES } from '@/features/prefs/prefs'
import { tr } from '~/i18n'

// The mix in the app's own screenshots: rain at the window, fire in the hearth, the blue-switch keyboard.
const MIX: [string, string, number][] = [
  [tr('Lluvia', 'Rain'), tr('Ventana', 'Window'), 45],
  [tr('Fuego', 'Fire'), tr('Chimenea', 'Fireplace'), 20],
  ['Café', tr('Cafetería', 'Coffee shop'), 0],
  [tr('Viento', 'Wind'), tr('Bosque', 'Forest'), 0],
  [tr('Teclado', 'Keyboard'), tr('Cherry azul', 'Cherry blue'), 30],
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
        <span className="radio__live">{tr('Radio — en directo', 'Radio — live')}</span>
        <span className="radio__state">
          {tr('En pausa', 'Paused')}
          <span className="radio__step">
            <button type="button" aria-label={tr('Emisora anterior', 'Previous station')} onClick={() => setI(stepStation(i, -1))}>
              ‹
            </button>
            <button type="button" aria-label={`${tr('Cambiar de emisora. Ahora', 'Change station. Now')}: ${st.name}`} onClick={() => setI(stepStation(i, 1))}>
              {tr('Emisora', 'Station')} {pos + 1}/{count} <span aria-hidden="true">›</span>
            </button>
          </span>
        </span>
      </div>
      <p className="radio__title" aria-live="polite">
        {st.title.split('\n').map((line, k) => (
          <span key={line}>
            {k > 0 && <br />}
            {line}
          </span>
        ))}
      </p>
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
            <p className="lbl">{tr('>>> Sonido', '>>> Sound')}</p>
            <h3 className="h-s">
              {tr(<>Tu propio fondo, <em>mezclado a mano.</em></>, <>Your own background, <em>mixed by hand.</em></>)}
            </h3>
            <p className="body">
              {tr(
                `${CHANNELS.length} canales, ${VARIANTS} variantes. Guarda ${MAX_SCENES} mezclas o compártelas con un enlace.`,
                `${CHANNELS.length} channels, ${VARIANTS} variants. Save ${MAX_SCENES} mixes or share them with a link.`,
              )}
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
