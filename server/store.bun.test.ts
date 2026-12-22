import { mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
// Runs under `bun test` (bun:sqlite does not exist in Vitest's Node): `bun run test` runs both.
import { describe, expect, it } from 'bun:test'
import { backUp } from './backup'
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

it('keeps one whole copy a day, and only the last ones', () => {
  const dir = mkdtempSync(join(tmpdir(), 'focus-backup-'))
  const store = openStore(':memory:')
  store.save({ idea: 'copied', uses: [], lang: 'es' })
  for (let day = 1; day <= 9; day++) {
    backUp(store.db, dir, 7, new Date(Date.UTC(2026, 11, day, 3)))
    backUp(store.db, dir, 7, new Date(Date.UTC(2026, 11, day, 4)))
  }
  expect(readdirSync(dir).sort()).toEqual([3, 4, 5, 6, 7, 8, 9].map((d) => `2026-12-0${d}.db`))
  const copy = openStore(join(dir, '2026-12-09.db'))
  expect(copy.list().map((r) => r.idea)).toEqual(['copied'])
  copy.close()
})
