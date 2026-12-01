/**
 * Prints the survey answers, newest first. Locally `bun run feedback:local`; in production `bun run feedback`
 * runs it inside the container (scripts/feedback.ts). `--json` prints the raw rows.
 */
import { printable } from './feedback'
import { openStore } from './store'

const store = openStore(process.env.DATABASE_PATH ?? 'data/feedback.db')
const rows = store.list()
store.close()

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(rows, null, 2))
} else if (rows.length === 0) {
  console.log('No answers yet.')
} else {
  for (const r of rows) {
    // What visitors typed goes through printable(): raw, an escape sequence in an idea would act on this terminal.
    console.log(`#${r.id} · ${r.created_at} UTC · ${r.lang || '?'} · ${printable(r.uses) || '(no features ticked)'}`)
    console.log(`  ${printable(r.idea).replaceAll('\n', '\n  ')}\n`)
  }
  console.log(`${rows.length} answer${rows.length === 1 ? '' : 's'}.`)
}
