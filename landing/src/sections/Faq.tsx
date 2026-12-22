import { Fragment, useState, type CSSProperties } from 'react'
import { DESKTOP } from '~/config'

const WINDOWS = '¿Por qué avisa Windows al instalarla?'

// Every answer comes from the project's README: nothing promised here that the app does not do.
const ALL: [string, string][] = [
  ['¿Necesito una cuenta?', 'No. Funciona al momento y guarda en tu navegador. La cuenta es opcional y solo añade sincronización entre dispositivos.'],
  [
    '¿Dónde se guardan mis tareas?',
    'En tu navegador. Si inicias sesión, se sincronizan con tu cuenta; la primera vez se fusionan con las del navegador (en un conflicto gana la de la cuenta y se descartan los duplicados).',
  ],
  [
    '¿En qué se diferencia la app de escritorio?',
    (DESKTOP ? '' : 'Todavía no se puede descargar. ') +
      'Es la misma sala, con lo que una pestaña no puede hacer: un temporizador flotante, un atajo que funciona desde cualquier programa y un icono en la bandeja. Se abre sin conexión. De momento no tiene cuentas: las tareas se quedan en ese equipo y no se sincronizan con la web.',
  ],
  [
    WINDOWS,
    'Porque es una beta y todavía no está firmada, así que Windows no reconoce al editor. En el aviso, pulsa «Más información» y después «Ejecutar de todas formas». Si prefieres no hacerlo, la web tiene la misma sala.',
  ],
  ['¿Por qué no suena nada al abrirla?', 'En la web, los navegadores bloquean el audio hasta que tocas la página. Haz clic en cualquier sitio una vez y empezará tu mezcla guardada.'],
  [
    '¿Los sonidos son grabaciones?',
    'Los ambientes son grabaciones reales con licencia CC0. Los sonidos de frecuencias, espaciales y suaves para la migraña se generan en el navegador; binaurales y espaciales necesitan auriculares.',
  ],
  ['¿Funciona en el móvil?', 'Sí. Por debajo de 1024 px se organiza en cuatro pestañas con controles a todo el ancho, y puedes añadirla a tu pantalla de inicio como una app.'],
  [
    '¿Puedo usarla o alojarla yo?',
    'Usarla aquí, sí, también en el trabajo. Y puedes alojar tu propia copia para uso no comercial. El código está a la vista, pero no se puede vender, modificar ni distribuir.',
  ],
  ['¿Qué se carga de fuera?', 'Al abrirla, nada. La radio carga un reproductor oficial de YouTube la primera vez que le das al play, con sus cookies. Si pegas un enlace, suena en el reproductor de ese servicio (YouTube, Spotify o Apple Podcasts), también con las suyas. La app no te sigue y su única cookie es la de tu sesión, si entras; las visitas solo se cuentan de forma anónima.'],
]

// Nothing to install on Windows yet, nothing for it to warn about.
const QA = DESKTOP?.windows ? ALL : ALL.filter(([q]) => q !== WINDOWS)

/** Up to here the answers open under their questions (responsive.css); wider, they share the right-hand side. */
const STACKED = '(max-width: 1100px)'

export default function Faq() {
  const [open, setOpen] = useState(0)
  // Beside the list there is always an answer to read; under it, a second tap closes it.
  const choose = (i: number) => setOpen(i === open && matchMedia(STACKED).matches ? -1 : i)

  return (
    <section id="faq" className="faq" data-scene="faq" aria-labelledby="faq-title">
      <div className="stack">
        <p className="lbl" data-reveal>
          [ 07 ] Preguntas
        </p>
        <h2 id="faq-title" className="h-l" data-reveal>
          Lo que suele <em>preguntarse.</em>
        </h2>
      </div>
      <div className="faq__list" style={{ '--n': QA.length } as CSSProperties} data-reveal>
        {QA.map(([q, a], i) => (
          <Fragment key={q}>
            <button type="button" className="faq__q" aria-expanded={open === i} aria-controls={`faq-${i}`} onClick={() => choose(i)}>
              {q}
            </button>
            <p id={`faq-${i}`} className={`faq__a${open === i ? ' is-open' : ''}`}>
              {a}
            </p>
          </Fragment>
        ))}
      </div>
    </section>
  )
}
