import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'

const source = readFileSync('landing/public/entry.js', 'utf8')

/** Where the landing sends the visitor on, or null when it stays. */
function enter(address: string, { kept = [], installed = false, blocked = false }: { kept?: string[]; installed?: boolean; blocked?: boolean } = {}) {
  const url = new URL(address, 'https://focus.example')
  const replace = vi.fn()
  const storage = {
    get length() {
      if (blocked) throw new DOMException('no', 'SecurityError')
      return kept.length
    },
    key: (i: number) => kept[i],
  }
  new Function('location', 'localStorage', 'matchMedia', 'navigator', source)({ pathname: url.pathname, hash: url.hash, search: url.search, replace }, storage, () => ({ matches: installed }), {})
  return replace.mock.calls[0]?.[0] ?? null
}

it('takes whoever already uses the app to it, and leaves the rest on the landing', () => {
  expect(enter('/', { kept: ['other', 'focus-space:prefs'] })).toBe('/app')
  expect(enter('/?utm=x', { kept: ['focus-space:tasks'] })).toBe('/app?utm=x')
  expect(enter('/', { installed: true })).toBe('/app')
  expect(enter('/')).toBeNull()
  expect(enter('/', { kept: ['other'] })).toBeNull()
  expect(enter('/', { blocked: true })).toBeNull()
  // picked on the landing itself
  expect(enter('/', { kept: ['focus-space:lang'] })).toBeNull()
})

it('always shows the landing at /conoce, and at an address with a section', () => {
  for (const address of ['/conoce', '/conoce/', '/#desktop']) expect(enter(address, { kept: ['focus-space:prefs'], installed: true }), address).toBeNull()
})

it('runs before the page', () => {
  expect(readFileSync('landing/index.html', 'utf8')).toMatch(/<script src="\/entry\.js"[^>]*><\/script>[\s\S]*<\/head>/)
})
