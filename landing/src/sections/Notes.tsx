import { useState } from 'react'
import { tr } from '~/i18n'

const PRIORITIES = tr(['—', 'Alta', 'Media', 'Baja'], ['—', 'High', 'Medium', 'Low'])
const STEPS = tr(['Repasar el alcance con el equipo', 'Calendario de pruebas', 'Enviar el borrador a revisión'], ['Go over the scope with the team', 'Testing calendar', 'Send the draft for review'])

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
        <span className={`lbl${active && !done ? ' acc' : ''}`}>{done ? tr('Hecha', 'Done') : active ? tr('Ahora', 'Now') : tr('Pendiente', 'Pending')}</span>
        <span className="tf-tools" aria-hidden="true">
          <span className="tf-mode">{tr('Pizarra', 'Whiteboard')}</span>
          <span className="tf-mode">{tr('Importar .md', 'Import .md')}</span>
        </span>
      </div>
      <div className="tf-pri" role="group" aria-label={tr('Prioridad de la tarea de muestra', 'The sample task\'s priority')}>
        <span className="lbl">{tr('Prioridad', 'Priority')}</span>
        {PRIORITIES.map((p, i) => (
          <button key={p} type="button" className={i === 1 ? 'pri-high' : undefined} aria-pressed={priority === i} aria-label={i ? undefined : tr('Sin prioridad', 'No priority')} onClick={() => setPriority(i)}>
            {p}
          </button>
        ))}
      </div>
      <p className="tf-title">{tr('Cerrar la propuesta del lunes', 'Finish Monday\'s proposal')}</p>
      <div className="rx-box">
        <div className="rx md">
          <h2>{tr('Qué falta por cerrar', 'What is left to close')}</h2>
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
            <p>{tr('Una sola prioridad: que se pueda usar.', 'A single priority: that it can be used.')}</p>
          </blockquote>
        </div>
      </div>
      <footer className="tf-foot">
        <span className="lbl">{tr('Guardado', 'Saved')}</span>
        <span className="tf-actions">
          <button type="button" className="btn" onClick={() => setDone(!done)}>
            {done ? tr('Marcar como pendiente', 'Mark as pending') : tr('Marcar como hecha', 'Mark as done')}
          </button>
          {!done && (
            <button type="button" className={`btn${active ? '' : ' primary'}`} onClick={() => setActive(!active)}>
              {active ? tr('Quitar de «Ahora»', 'Remove from “Now”') : tr('Hacer ahora', 'Do it now')}
            </button>
          )}
        </span>
      </footer>
    </article>
  )
}
