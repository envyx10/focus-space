import type { Task } from '@/features/tasks/types'

const norm = (s: string) => s.trim().toLowerCase()

/** Two copies of one task: same title, both done or both pending, and no notes on one side that the other would lose. */
const same = (a: Task, b: Task) =>
  norm(a.text) === norm(b.text) && a.done === b.done && (!a.description || !b.description || a.description === b.description)

/** The task in `merged` that took the place of a local one dropped as a duplicate, if it was. */
export const twinOf = (local: Task, merged: Task[]): Task | undefined =>
  merged.some((t) => t.id === local.id) ? undefined : merged.find((t) => same(t, local))

/**
 * Folds the browser-only tasks into the account's tasks on first sign-in. Remote always wins conflicts, but a local
 * task dropped as a duplicate hands its notes to the account's copy when that one has none, so they aren't lost when
 * the local copy is deleted.
 */
export function mergeTasks(local: Task[], remote: Task[]): Task[] {
  const merged = [...remote]
  const ids = new Set(remote.map((t) => t.id))
  const byText = new Map<string, number[]>()
  remote.forEach((t, i) => byText.set(norm(t.text), [...(byText.get(norm(t.text)) ?? []), i]))
  for (const t of local) {
    if (ids.has(t.id)) continue
    // Against the merged copy: it may already hold another local task's notes.
    const twin = byText.get(norm(t.text))?.find((i) => same(merged[i]!, t))
    if (twin === undefined) merged.push(t)
    else if (t.description && !merged[twin]!.description) merged[twin] = { ...merged[twin]!, description: t.description }
  }
  const activeId = merged.find((t) => t.active)?.id
  return merged.map((t) => (t.active && t.id !== activeId ? { ...t, active: false } : t))
}
