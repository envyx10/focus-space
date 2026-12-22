import { useState } from 'react'

const PRIORITIES = ['—', 'Alta', 'Media', 'Baja']
const STEPS = ['Repasar el alcance con el equipo', 'Calendario de pruebas', 'Enviar el borrador a revisión']

/**
 * A task's notes as the app shows them: the same markup as src/features/tasks/components/TaskDetail.tsx, dressed by the
 * app's own stylesheets (imported in main.tsx), so the two can't drift apart. Ticks, priority and the two buttons work;
 * the text is a sample.
 */
export default function Notes() {
  const [priority, setPriority] = useState(1)
  const [ticked, setTicked] = useState([true, false, false])
  const [done, setDone] = useState(false)
  const [active, setActive] = useState(true)
  return (
    <article className={`tf-detail${done ? ' dn' : ''}`}>
      <div className="tf-meta">
        <span className="num">01</span>
        <span className={`lbl${active && !done ? ' acc' : ''}`}>{done ? 'Hecha' : active ? 'Ahora' : 'Pendiente'}</span>
        <span className="tf-tools" aria-hidden="true">
          <span className="tf-mode">Pizarra</span>
          <span className="tf-mode">Importar .md</span>
        </span>
      </div>
      <div className="tf-pri" role="group" aria-label="Prioridad de la tarea de muestra">
        <span className="lbl">Prioridad</span>
        {PRIORITIES.map((p, i) => (
          <button key={p} type="button" className={i === 1 ? 'pri-high' : undefined} aria-pressed={priority === i} aria-label={i ? undefined : 'Sin prioridad'} onClick={() => setPriority(i)}>
            {p}
          </button>
        ))}
      </div>
      <p className="tf-title">Cerrar la propuesta del lunes</p>
      <div className="rx-box">
        <div className="rx md">
          <h2>Qué falta por cerrar</h2>
          <ul data-type="taskList">
            {STEPS.map((s, i) => (
              <li key={s} data-checked={ticked[i]}>
                <label>
                  <input type="checkbox" aria-label={s} checked={ticked[i]} onChange={() => setTicked((t) => t.map((x, k) => (k === i ? !x : x)))} />
                </label>
                <div>
                  <p>{s}</p>
                </div>
              </li>
            ))}
          </ul>
          <blockquote>
            <p>Una sola prioridad: que se pueda usar.</p>
          </blockquote>
        </div>
      </div>
      <footer className="tf-foot">
        <span className="lbl">Guardado</span>
        <span className="tf-actions">
          <button type="button" className="btn" onClick={() => setDone(!done)}>
            {done ? 'Marcar como pendiente' : 'Marcar como hecha'}
          </button>
          {!done && (
            <button type="button" className={`btn${active ? '' : ' primary'}`} onClick={() => setActive(!active)}>
              {active ? 'Quitar de «Ahora»' : 'Hacer ahora'}
            </button>
          )}
        </span>
      </footer>
    </article>
  )
}
