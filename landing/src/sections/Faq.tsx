import { Fragment, useState, type CSSProperties } from 'react'
import { DESKTOP } from '~/config'
import { tr } from '~/i18n'

const WINDOWS = tr('¿Por qué avisa Windows al instalarla?', 'Why does Windows warn me when I install it?')

// Every answer comes from the project's README: nothing promised here that the app does not do.
const ALL: [string, string][] = [
  [tr('¿Necesito una cuenta?', 'Do I need an account?'), tr('No. Funciona al momento y guarda en tu navegador. La cuenta es opcional y solo añade sincronización entre dispositivos.', 'No. It works right away and saves in your browser. The account is optional and only adds syncing between devices.')],
  [
    tr('¿Dónde se guardan mis tareas?', 'Where are my tasks kept?'),
    tr('En tu navegador. Si inicias sesión, se sincronizan con tu cuenta; la primera vez se fusionan con las del navegador (en un conflicto gana la de la cuenta y se descartan los duplicados).', 'In your browser. If you sign in, they sync with your account; the first time they are merged with the ones in the browser (in a conflict the account’s wins, and duplicates are dropped).'),
  ],
  [
    tr('¿En qué se diferencia la app de escritorio?', 'How is the desktop app different?'),
    (DESKTOP ? '' : tr('Todavía no se puede descargar. ', 'It cannot be downloaded yet. ')) +
      tr('Es la misma sala, con lo que una pestaña no puede hacer: un temporizador flotante, un atajo que funciona desde cualquier programa y un icono en la bandeja. Se abre sin conexión. De momento no tiene cuentas: las tareas se quedan en ese equipo y no se sincronizan con la web.', 'It is the same room, with what a tab cannot do: a floating timer, a shortcut that works from any program and an icon in the tray. It opens offline. It has no accounts for now: tasks stay on that computer and do not sync with the web.'),
  ],
  [
    WINDOWS,
    tr('Porque es una beta y todavía no está firmada, así que Windows no reconoce al editor. En el aviso, pulsa «Más información» y después «Ejecutar de todas formas». Si prefieres no hacerlo, la web tiene la misma sala.', 'Because it is a beta and is not signed yet, so Windows does not know the publisher. In the warning, press “More info” and then “Run anyway”. If you would rather not, the web has the same room.'),
  ],
  [tr('¿Por qué no suena nada al abrirla?', 'Why is there no sound when I open it?'), tr('En la web, los navegadores bloquean el audio hasta que tocas la página. Haz clic en cualquier sitio una vez y empezará tu mezcla guardada.', 'On the web, browsers block audio until you touch the page. Click anywhere once and your saved mix will start.')],
  [
    tr('¿Los sonidos son grabaciones?', 'Are the sounds recordings?'),
    tr('Los ambientes son grabaciones reales con licencia CC0. Los sonidos de frecuencias, espaciales y suaves para la migraña se generan en el navegador; binaurales y espaciales necesitan auriculares.', 'The ambient ones are real recordings under a CC0 license. The frequency, spatial and migraine-friendly sounds are made in the browser; binaural and spatial ones need headphones.'),
  ],
  [tr('¿Funciona en el móvil?', 'Does it work on a phone?'), tr('Sí. Por debajo de 1024 px se organiza en cuatro pestañas con controles a todo el ancho, y puedes añadirla a tu pantalla de inicio como una app.', 'Yes. Below 1024 px it is arranged in four tabs with full-width controls, and you can add it to your home screen like an app.')],
  [
    tr('¿Puedo usarla o alojarla yo?', 'Can I use it or host it myself?'),
    tr('Usarla aquí, sí, también en el trabajo. Y puedes alojar tu propia copia para uso no comercial. El código está a la vista, pero no se puede vender, modificar ni distribuir.', 'Use it here, yes, at work too. And you can host your own copy for noncommercial use. The code is there to read, but it may not be sold, changed or distributed.'),
  ],
  [tr('¿Qué se carga de fuera?', 'What is loaded from outside?'), tr('Al abrirla, nada. La radio carga un reproductor oficial de YouTube la primera vez que le das al play, con sus cookies. Si pegas un enlace, suena en el reproductor de ese servicio (YouTube, Spotify o Apple Podcasts), también con las suyas. La app no te sigue y su única cookie es la de tu sesión, si entras; las visitas solo se cuentan de forma anónima.', 'When you open it, nothing. The radio loads an official YouTube player the first time you press play, with its cookies. If you paste a link, it plays in that service’s player (YouTube, Spotify or Apple Podcasts), also with theirs. The app does not track you and its only cookie is your session’s, if you sign in; visits are only counted anonymously.')],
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
          {tr('[ 07 ] Preguntas', '[ 07 ] Questions')}
        </p>
        <h2 id="faq-title" className="h-l" data-reveal>
          {tr(<>Lo que suele <em>preguntarse.</em></>, <>What people <em>ask.</em></>)}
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
