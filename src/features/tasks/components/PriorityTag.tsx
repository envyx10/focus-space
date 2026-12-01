import type { Priority } from '@/features/tasks/types'
import { useT } from '@/i18n'

/**
 * The priority as a small word before the title ("ALTA"), so it reads without relying on colour. With `slot`, it
 * sits in a fixed-width box (empty when the task has none), so the titles of a list all start at the same place.
 */
export default function PriorityTag({ priority, slot = false }: { priority?: Priority | null; slot?: boolean }) {
  const t = useT()
  const name = priority ? t(`tasks.priority.${priority}`) : ''
  const tag = priority ? (
    <span className={`pri pri-${priority}`} title={t('tasks.priorityOf', { p: name })}>
      {name}
    </span>
  ) : null
  return slot ? <span className="pri-slot">{tag}</span> : tag
}
