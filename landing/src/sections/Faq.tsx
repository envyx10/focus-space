// Every answer comes from the project's README: nothing promised here that the app does not do.
const QA: [string, string][] = [
  ['¿Necesito una cuenta?', 'No. Funciona al momento y guarda en tu navegador. La cuenta es opcional y solo añade sincronización entre dispositivos.'],
  [
    '¿Dónde se guardan mis tareas?',
    'En tu navegador. Si inicias sesión, se sincronizan con tu cuenta; la primera vez se fusionan con las del navegador (en un conflicto gana la de la cuenta y se descartan los duplicados).',
  ],
  ['¿Por qué no suena nada al abrirla?', 'Los navegadores bloquean el audio hasta que tocas la página. Haz clic en cualquier sitio una vez y empezará tu mezcla guardada.'],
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

export default function Faq() {
  return (
    <section id="faq" className="faq" data-scene="faq" aria-labelledby="faq-title">
      <div className="stack faq__head">
        <p className="lbl" data-reveal>
          [ 06 ] Preguntas
        </p>
        <h2 id="faq-title" className="h-l" data-reveal>
          Lo que suele <em>preguntarse.</em>
        </h2>
      </div>
      <div className="faq__list">
        {QA.map(([q, a], i) => (
          <details key={q} className="qa" data-reveal open={i === 0}>
            <summary>
              <span className="lbl">{String(i + 1).padStart(2, '0')}</span>
              <span className="h-s">{q}</span>
              <span className="qa__sign" aria-hidden="true" />
            </summary>
            <p className="body">{a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
