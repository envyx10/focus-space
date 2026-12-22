import { newId } from '@/shared/lib/id'
import { useCallback, useEffect, useRef, useState } from 'react'
import { LocalSaveError } from '@/features/tasks/data/localRepo'
import { byPriority, reorder, sortTasks } from '@/features/tasks/order'
import type { Priority, Task, TaskRepo } from '@/features/tasks/types'

const RETRY_MS = 10_000

export function useTasks(repo: TaskRepo) {
  const [tasks, setTasks] = useState<Task[]>([])
  // The repo whose list is on screen: switching repos (signing in or out) is "not loaded" until its list arrives.
  const [loadedRepo, setLoadedRepo] = useState<TaskRepo | null>(null)
  const loaded = loadedRepo === repo
  // "loaded" also comes after a failed read, with whatever was on screen before; this one, only once the list was read.
  const [readRepo, setReadRepo] = useState<TaskRepo | null>(null)
  const read = readRepo === repo
  // The repo that couldn't save: another one (signing in or out) starts without the warning.
  const [failing, setFailing] = useState<TaskRepo | null>(null)
  const error = failing === repo
  const setError = useCallback((on: boolean) => setFailing(on ? repo : null), [repo])
  // The browser itself refused to store (not a network failure): what's on screen is the only copy until a retry works.
  const [notStored, setNotStored] = useState<TaskRepo | null>(null)
  const localError = error && notStored === repo
  // Tasks changed in memory whose last write failed: written again with the next change or retry.
  const unsaved = useRef(new Set<string>())
  // Always the list on screen: show() sets it with every change, so callbacks never act on a stale copy.
  const tasksRef = useRef(tasks)
  // Bumped on every repo switch so a slow list() from the previous repo (e.g. the account
  // after signing out) can never overwrite the current one.
  const generation = useRef(0)

  const show = (next: Task[]) => {
    tasksRef.current = sortTasks(next)
    setTasks(tasksRef.current)
  }

  const reload = useCallback(async () => {
    const gen = generation.current
    const list = await repo.list()
    if (gen !== generation.current) return
    show(list)
    setLoadedRepo(repo)
    setReadRepo(repo)
    // Reading also sends what was waiting: with nothing left, the warning goes.
    if (repo.unsent && !unsaved.current.size) setError(repo.unsent())
  }, [repo, setError])

  useEffect(() => {
    generation.current++
    // What the list before could not save is not this one's problem.
    unsaved.current.clear()
    reload().catch(() => setLoadedRepo(repo))
  }, [reload, repo])

  // Optimistic: the UI updates first. A repo that keeps what it couldn't save (the account's) sends it again later, and
  // one whose browser can't store has its only copy on screen: neither rolls back. Any other goes back to what it holds.
  const persist = useCallback(
    async (work: () => Promise<unknown>, ids: string[] = []) => {
      try {
        await work()
        ids.forEach((id) => unsaved.current.delete(id))
        if (!unsaved.current.size && !repo.unsent?.()) {
          setError(false)
          setNotStored(null)
        }
      } catch (e) {
        setError(true)
        if (e instanceof LocalSaveError) {
          ids.forEach((id) => unsaved.current.add(id))
          setNotStored(repo)
          return
        }
        if (!repo.unsent?.()) await reload().catch(() => {})
      }
    },
    [repo, reload, setError],
  )

  const commit = useCallback(
    async (next: Task[]) => {
      const prev = new Map(tasksRef.current.map((t) => [t.id, t]))
      show(next)
      const changed = next.filter((t) => prev.get(t.id) !== t || unsaved.current.has(t.id))
      await persist(() => (repo.saveMany ? repo.saveMany(changed) : Promise.all(changed.map((t) => repo.save(t)))), changed.map((t) => t.id))
    },
    [repo, persist],
  )

  const add = useCallback(
    async (text: string) => {
      const clean = text.trim()
      if (!clean) return
      const t: Task = { id: newId(), text: clean, done: false, active: false, createdAt: new Date().toISOString() }
      await commit([...tasksRef.current, t])
    },
    [commit],
  )

  const toggle = useCallback(
    (id: string) =>
      commit(tasksRef.current.map((t) => (t.id === id ? { ...t, done: !t.done, active: t.done ? t.active : false } : t))),
    [commit],
  )

  const edit = useCallback(
    async (id: string, text: string) => {
      const clean = text.trim()
      if (!clean) return
      await commit(tasksRef.current.map((t) => (t.id === id ? { ...t, text: clean } : t)))
    },
    [commit],
  )

  // Another tab changed the tasks: show its version, unless this tab holds changes it couldn't store yet.
  useEffect(
    () =>
      repo.subscribe?.(() => {
        if (!unsaved.current.size) reload().catch(() => {})
      }),
    [repo, reload],
  )

  // While the browser refuses to store, keep trying: freeing space (or leaving private mode limits) saves everything.
  useEffect(() => {
    if (!localError) return
    const id = setInterval(() => commit(tasksRef.current), RETRY_MS)
    return () => clearInterval(id)
  }, [localError, commit])

  // The account's changes that didn't get through: reading the list sends them again.
  useEffect(() => {
    if (!error || localError || !repo.unsent) return
    const id = setInterval(() => void reload().catch(() => {}), RETRY_MS)
    return () => clearInterval(id)
  }, [error, localError, repo, reload])

  const describe = useCallback(
    (id: string, description: string) =>
      commit(tasksRef.current.map((t) => (t.id === id && (t.description ?? '') !== description ? { ...t, description } : t))),
    [commit],
  )

  const setActive = useCallback(
    (id: string | null) =>
      commit(
        tasksRef.current.map((t) => {
          const active = t.id === id && !t.done
          return t.active === active ? t : { ...t, active }
        }),
      ),
    [commit],
  )

  // Drag (or Alt+arrow) a pending task to another place among the pending ones.
  const move = useCallback(
    async (id: string, to: number) => {
      const changed = new Map(reorder(tasksRef.current, id, to).map((t) => [t.id, t]))
      if (changed.size) await commit(tasksRef.current.map((t) => changed.get(t.id) ?? t))
    },
    [commit],
  )

  const prioritize = useCallback(
    (id: string, priority: Priority | null) =>
      commit(tasksRef.current.map((t) => (t.id === id && (t.priority ?? null) !== priority ? { ...t, priority } : t))),
    [commit],
  )

  const sortByPriority = useCallback(async () => {
    const changed = new Map(byPriority(tasksRef.current).map((t) => [t.id, t]))
    if (changed.size) await commit(tasksRef.current.map((t) => changed.get(t.id) ?? t))
  }, [commit])

  const remove = useCallback(
    async (id: string) => {
      show(tasksRef.current.filter((t) => t.id !== id))
      await persist(() => repo.remove(id))
    },
    [repo, persist],
  )

  // Puts a deleted task back as it was (undo), except "active" if another task took that over meanwhile.
  const restore = useCallback(
    async (task: Task) => {
      if (tasksRef.current.some((t) => t.id === task.id)) return
      const back = task.active && tasksRef.current.some((t) => t.active) ? { ...task, active: false } : task
      await commit([...tasksRef.current, back])
    },
    [commit],
  )

  const clearDone = useCallback(async () => {
    const done = tasksRef.current.filter((t) => t.done)
    if (!done.length) return
    show(tasksRef.current.filter((t) => !t.done))
    await persist(() => Promise.all(done.map((t) => repo.remove(t.id))))
  }, [repo, persist])

  const addMany = useCallback(
    async (incoming: Task[]) => {
      const have = new Set(tasksRef.current.map((t) => t.id))
      const fresh = incoming.filter((t) => !have.has(t.id))
      if (fresh.length) await commit([...tasksRef.current, ...fresh])
    },
    [commit],
  )

  return { tasks, loaded, read, error, localError, reload, add, toggle, edit, describe, move, prioritize, sortByPriority, remove, setActive, restore, clearDone, addMany }
}

export type TasksApi = ReturnType<typeof useTasks>
