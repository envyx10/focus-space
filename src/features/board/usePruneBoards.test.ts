import 'fake-indexeddb/auto'
import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { TASKS_KEY } from '@/features/tasks/data/localRepo'
import type { Task } from '@/features/tasks/types'
import { loadBoard, saveBoard, type Board } from './boardStore'

const drawn: Board = { elements: [{ id: 'r', type: 'rectangle' }], files: {} }
const task = (id: string): Task => ({ id, text: id, done: false, active: false, createdAt: '2026-12-22T00:00:00.000Z' })
const settle = () => new Promise((resolve) => setTimeout(resolve, 50))
/** A fresh page load: the hook prunes once per load. */
const load = async (tasks: Task[], read: boolean, owner: string | null = null) => {
  vi.resetModules()
  const { usePruneBoards } = await import('./usePruneBoards')
  renderHook(() => usePruneBoards(tasks, read, owner))
  await settle()
}

beforeEach(async () => {
  localStorage.clear()
  await saveBoard('gone', drawn)
})

it('the last task deleted takes its board with it', async () => {
  localStorage.setItem(TASKS_KEY, '[]')
  await load([], true)
  expect(await loadBoard('gone')).toBeNull()
})

it('keeps every board when the list is not there to say which tasks exist', async () => {
  await load([], true)
  expect(await loadBoard('gone')).toEqual(drawn)
})

it('keeps every board after a failed read, whatever tasks are on screen', async () => {
  await load([task('other')], false, 'ana')
  expect(await loadBoard('gone')).toEqual(drawn)
})

it('an account whose list came back empty has no boards left here', async () => {
  await load([], true, 'ana')
  expect(await loadBoard('gone')).toBeNull()
})
