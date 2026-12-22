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

describe('daily copies', () => {
  const day = (d: number, hour = 3) => new Date(Date.UTC(2026, 11, d, hour))
  const open = () => {
    const dir = mkdtempSync(join(tmpdir(), 'focus-backup-'))
    const path = join(dir, 'feedback.db')
    const store = openStore(path)
    store.save({ idea: 'copied', uses: [], lang: 'es' })
    return { store, path, copies: join(dir, 'backups') }
  }

  it('keeps one whole copy a day, and only the last ones', async () => {
    const { store, path, copies } = open()
    for (let d = 1; d <= 5; d++) {
      await backUp(path, copies, 3, day(d))
      await backUp(path, copies, 3, day(d, 4))
    }
    expect(readdirSync(copies).sort()).toEqual(['2026-12-03.db', '2026-12-04.db', '2026-12-05.db'])
    store.close()
    const copy = openStore(join(copies, '2026-12-05.db'))
    expect(copy.list().map((r) => r.idea)).toEqual(['copied'])
    copy.close()
  })

  it('makes room even when today it cannot copy, but never drops the only one left', async () => {
    const { store, path, copies } = open()
    for (const d of [1, 2]) await backUp(path, copies, 7, day(d))
    await expect(backUp(`${path}-missing`, copies, 3, day(20))).rejects.toThrow()
    expect(readdirSync(copies)).toEqual(['2026-12-02.db'])
    await backUp(path, copies, 0, day(20))
    expect(readdirSync(copies)).toEqual([])
    store.close()
  })
})
