import { describe, expect, it } from 'vitest'
import type { Task } from '@/features/tasks/types'
import { mergeTasks } from './merge'

const t = (id: string, text: string, extra: Partial<Task> = {}): Task => ({
  id,
  text,
  done: false,
  active: false,
  createdAt: '2026-10-30T09:00:00.000Z',
  ...extra,
})

describe('mergeTasks', () => {
  it('union by id, remote wins', () => {
    const out = mergeTasks([t('a', 'local'), t('b', 'B')], [t('a', 'remote'), t('c', 'C')])
    expect(out.map((x) => [x.id, x.text]).sort()).toEqual([
      ['a', 'remote'],
      ['b', 'B'],
      ['c', 'C'],
    ])
  })

  it('same text is not duplicated', () => {
    const out = mergeTasks([t('l', ' Leer ')], [t('r', 'leer')])
    expect(out.map((x) => x.id)).toEqual(['r'])
  })

  it('at most one active, remote preferred', () => {
    const out = mergeTasks([t('l', 'local', { active: true })], [t('r', 'remote', { active: true })])
    expect(out.filter((x) => x.active).map((x) => x.id)).toEqual(['r'])
  })

  it('keeps a local active task when remote has none', () => {
    const out = mergeTasks([t('l', 'local', { active: true })], [t('r', 'remote')])
    expect(out.filter((x) => x.active).map((x) => x.id)).toEqual(['l'])
  })

  it("a local duplicate (same text) hands its notes to the account's copy instead of losing them", () => {
    const out = mergeTasks([t('l', 'Leer', { description: 'mis notas' })], [t('r', 'leer'), t('s', 'Otra', { description: 'ya' })])
    expect(out.map((x) => [x.id, x.description])).toEqual([
      ['r', 'mis notas'],
      ['s', 'ya'],
    ])
  })

  it('keeps both when one is done and the other pending, or each has its own notes', () => {
    const done = mergeTasks([t('l', 'Gym', { description: 'new' })], [t('r', 'gym', { done: true, description: 'old' })])
    expect(done.map((x) => x.id)).toEqual(['r', 'l'])
    const notes = mergeTasks([t('l', 'Gym', { description: 'new' })], [t('r', 'gym', { description: 'old' })])
    expect(notes.map((x) => x.description)).toEqual(['old', 'new'])
  })

  it('two local copies with different notes never share the one account task', () => {
    const out = mergeTasks([t('a', 'Gym', { description: 'one' }), t('b', 'Gym', { description: 'two' })], [t('r', 'gym')])
    expect(out.map((x) => [x.id, x.description])).toEqual([
      ['r', 'one'],
      ['b', 'two'],
    ])
  })
})
