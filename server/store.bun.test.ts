// Runs under `bun test` (bun:sqlite does not exist in Vitest's Node): `bun run test` runs both.
import { describe, expect, it } from 'bun:test'
import { openStore } from './store'

describe('openStore', () => {
  it('creates the table and keeps answers, newest first', () => {
    const store = openStore(':memory:')
    store.save({ idea: 'más radios', uses: ['radio', 'tasks'], lang: 'es' })
    store.save({ idea: 'dark mode', uses: [], lang: '' })
    const rows = store.list()
    expect(rows.map((r) => [r.idea, r.uses, r.lang])).toEqual([
      ['dark mode', '', ''],
      ['más radios', 'radio,tasks', 'es'],
    ])
    expect(rows[0].created_at).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/)
    store.ping()
    store.close()
  })
})
